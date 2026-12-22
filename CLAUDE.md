# Beacon — Instructions for Claude Code

Beacon is a local-first "communication cockpit" Electron app — see `README.md` for the product
pitch, `docs/ARCHITECTURE.md` for how it's actually built, `docs/PLAN.md`/`docs/PLAN_TILING.md`/
`docs/PLAN_WEBVIEW_MIGRATION.md` for the three approved plans behind it (original single-view V1,
the Wave-Terminal-style tiling pivot, then the `<webview>`+tabs+titlebar+wallpaper round),
`NOT_FOR_V1.md` for what's explicitly out of scope, and `TODO.md` for what's known to still be
missing or rough. Read `docs/ARCHITECTURE.md` before making non-trivial changes — it documents
real gotchas (the `<webview>`/reverse-portal warm pool, the wallpaper protocol privilege
requirement, tab-scoped partitions) that are easy to silently break.

## Tech stack (non-negotiable — don't swap these without asking)

Electron + React + TypeScript, `electron-vite` (three independent builds: main/preload/renderer),
Tailwind v4 (CSS-first `@theme` tokens in `src/renderer/index.css`, not a `tailwind.config.ts`),
hand-rolled shadcn-style primitives over Radix (`src/renderer/components/ui/`), `motion` for
animation, **Zustand** for renderer state (not Jotai, even though Wave Terminal — the design
inspiration — uses Jotai), `better-sqlite3` for persistence, `react-dnd` for tile drag-and-drop,
`react-reverse-portal` for keeping `<webview>`s mounted across tile moves, electron-builder for
packaging.

When adding a dependency, pin the exact current version via `npm view <pkg> version` /
`npm view <pkg> peerDependencies` rather than guessing a version from memory — training data goes
stale and Electron/Vite major versions move fast. Check peer-dependency compatibility with the
already-pinned `vite`/`react` majors before installing.

## Architectural conventions established in this codebase

- **Main process is the sole source of truth.** The renderer never mutates state directly — UI
  actions call `window.beaconAPI.*` (the `contextBridge` surface in `src/preload/index.ts`),
  which sends IPC to main; main mutates `AppStateStore` (`src/main/app-state.ts`), persists to
  SQLite, and broadcasts the new state back. Renderer Zustand stores are reactive caches of that
  broadcast — *except* `useLayoutStore` (also the live write surface during an in-progress
  drag/resize, committed to main only at gesture boundaries) and `useWarmPoolStore`/
  `useNavStateStore` (purely renderer-local, never synced from main — see below for why). Don't
  add a third pattern for "renderer owns some state" without a good reason.
- **All IPC channel names live in `src/shared/ipc-channels.ts`** (the `IPC` const object) and
  **all cross-process types live in `src/shared/types.ts`**. Never hand-type a channel string or
  duplicate a type anywhere else.
- **High-frequency channels stay separate from the full state broadcast.** Badge updates have
  their own channel (`BADGE_REPORT`/`BADGES_UPDATE`) rather than riding along on
  `app-state:broadcast`, so a fast-firing title change doesn't force a full-state re-render.
- **Each service is hosted in a real DOM `<webview>` element, not a native `WebContentsView`.**
  This was a deliberate migration after three bugs (Settings/tooltips rendering behind tile
  content, drag-and-drop not receiving events, wallpaper-through-content being impossible) all
  traced to `WebContentsView` being a separate native compositor layer that's always on top,
  always eats pointer input first, and can't be styled with `opacity`. `<webview>` is a normal
  element — it respects z-index, `pointer-events`, and `opacity`, which is what makes Settings/
  tooltips/drag-overlays/wallpaper all work correctly now. If you're about to reach for
  `WebContentsView`/`BrowserView` for anything, don't — use `<webview>` and follow the existing
  pattern.
- **Every service's `<webview>` must stay mounted across tile moves/opens/closes** (the "always
  warm" principle — closing a tile shouldn't stop a service from receiving notifications). This is
  solved with `react-reverse-portal`: `WarmPool.tsx` (rendered once, outside the tiling tree) owns
  one `<InPortal>` per `(tabId, serviceId)` key; whichever `TileLeaf` displays that service renders
  the matching `<OutPortal>`. Moving a tile only changes which `OutPortal` shows it — the
  underlying `<webview>` DOM node and guest process are never touched. Don't render a `<webview>`
  directly inside `TileLeaf`/`TileNode` — it'll lose its loaded state on every tree edit.
- **The "always warm" goal above is not met today** (measured 2026-12-21): the portal detaches a
  `<webview>` that no tile shows, which stops it, and moving a tile reloads its page. Don't rely on
  a service running without a tile until the `TODO.md` item about it is done.
- **Warmth is gated by `enabled && preload`, not by whether a service currently has a tile.**
  This was a real near-bug caught during implementation: gating by tile-presence would have
  silently broken "always warm regardless of being open," a principle from the very first phase of
  this project. The `tabWarmth` setting controls *which tabs* get warmed (active tab only vs.
  every tab), not whether an untiled-but-enabled service stays warm within a warmed tab.
- **Badges and navigation are renderer-sourced now**, not main-sourced. `<webview>` exposes
  `page-title-updated`/`did-navigate`/`did-navigate-in-page` as real DOM events directly on the
  element (`addEventListener`, not JSX props) and `goBack()`/`goForward()`/`reload()`/`getURL()`
  as methods — no IPC round-trip needed for navigation at all; badges still get centrally
  broadcast (`BADGE_REPORT` → main → `BADGES_UPDATE`) since the dock needs cross-component
  visibility.
- **`<webview>` attachment is validated main-side as a security boundary.**
  `window.webContents.on('will-attach-webview', ...)` in `main-window.ts` rejects any partition
  string that doesn't match a currently-known `(tabId, serviceId)` pair and force-hardens every
  guest's `webPreferences` regardless of what was requested. If you add a new way to spin up a
  webview, it still has to go through this gate.
- **Tabs are isolated profiles**: own tile layout, own session partition
  (`persist:tab-<tabId>-service-<serviceId>`, via `src/shared/session-partition.ts`). Which
  services *exist* stays global. Don't make `ServiceConfig` per-tab.
- **Design tokens, not ad hoc colors.** The frosted-glass system (`--color-glass`,
  `--color-glass-strong`, `--color-glass-border`, `--color-glass-hover` in `index.css`) is the
  whole app's visual language. Their alpha channels multiply by `--glass-opacity-multiplier`
  (default `1`, only changed when a wallpaper + opacity setting is active) — don't bypass that by
  hand-writing a translucency value.
- **Custom Electron protocols serving page subresources (`<img>`/`<video>`/`<audio>` src, not just
  fetch/XHR) need `protocol.registerSchemesAsPrivileged(...)` called at module load, before
  `app.whenReady()`** — `protocol.handle()` alone, even called correctly, is not sufficient for
  that case. Found the hard way with the wallpaper feature; see `wallpaper-manager.ts`.
  **All custom schemes must be registered in one single call, in `src/main/protocols.ts`** — not
  one call per feature module. A second separate call from a different module (added for the
  notification-sound feature) silently *replaced* the first call's privileges instead of adding to
  them, which completely broke the wallpaper (CSP started blocking it) with no error pointing at
  the actual cause. Add new schemes to `protocols.ts`'s existing array; don't call
  `registerSchemesAsPrivileged` anywhere else.
- **`NOT_FOR_V1.md` is where tempting-but-out-of-scope ideas go.** If a feature feels tempting
  while working on something else, add it there instead of building it. It also documents the
  deliberate scope reversal on tiling/workspace-manager — read its top note before assuming
  "Beacon is not a browser" still fully applies.
- **Adding a new entry to `DEFAULT_SERVICES` automatically reaches existing installs, not just
  fresh ones.** `seedMissingDefaultServices` (`src/main/db/repository.ts`) runs on every startup
  alongside the empty-table-only `seedServicesIfEmpty`, and additively inserts any default whose
  `id` isn't already in the `services` table — without touching rows that already exist. Don't
  write a one-off migration for a new built-in service; just add it to the array.
- **Importing a non-trivial binary asset (image, etc.) into the renderer via a plain relative
  `import` can crash the entire app** with `Uncaught ReferenceError: Cannot access 'URL' before
  initialization` (a blank window, nothing rendered, no error visible without a devtools/console
  listener). Cause: Vite emits `new URL(asset, import.meta.url)` for any imported asset over the
  inline-size threshold, and `react-dnd`'s `NativeTypes` module declares an unrelated top-level
  `const URL = "__NATIVE_URL__"` that shadows the real global once Rollup flattens everything into
  one bundle scope — any reference to `URL` earlier in the bundle than that `const` hits its TDZ.
  Fix: import the asset with Vite's `?inline` query suffix to force a base64 data-URI instead (see
  `AppMenuButton.tsx`/`AboutDialog.tsx`). This isn't asset-specific — it'll resurface for any future
  non-inlined asset import as long as `react-dnd` is a dependency.
- **Adding a column to the `services` table needs an explicit `ALTER TABLE` migration, not just an
  updated `CREATE TABLE`.** `services` is column-per-field (not a JSON blob), so
  `CREATE TABLE IF NOT EXISTS` in `schema.ts` only helps brand-new installs — existing installs'
  tables already exist and silently keep their old columns. `database.ts`'s `addColumnIfMissing`
  (checked via `PRAGMA table_info`) is the additive-migration mechanism for this case, parallel to
  `seedMissingDefaultServices` above but for schema instead of rows.
- **Beacon is no longer strictly one `BrowserWindow`** — the chat-bubble feature added a persistent
  hidden stack window and an on-demand expand window (`src/main/notification-bubbles.ts`). Both
  reuse the main renderer bundle via a hash-route check in `main.tsx` rather than a second Vite
  entry point; if you add another always-on-top/utility window, follow that pattern rather than
  wiring a new build entry. Any window hosting a `<webview>` must call the exported
  `registerWebviewSecurity(window)` (`main-window.ts`) on itself — it's a per-`WebContents` hook,
  not global, so it doesn't automatically cover a new window just because the main one has it.
- **A persistent hidden window (like the bubble stack) silently breaks the normal "close window to
  quit" behavior** — Electron's `'window-all-closed'` never fires while anything is still alive,
  hidden or not. `main-window.ts`'s `'close'` handler calls `destroyBubbleWindows()` whenever the
  close isn't being intercepted for tray, specifically to keep quitting working. If you add another
  long-lived background window, it needs the same treatment.
- **A standalone script run via `npx electron <script>.cjs` (a bare script path, not `npx electron
  .`) gets a *different* `userData` path** — Electron falls back to its own default app name
  ("Electron") instead of reading `name` from `package.json` ("beacon"), so
  `app.getPath('userData')` silently resolves to `%APPDATA%\Electron\` instead of the real
  `%APPDATA%\beacon\`. Cost real debugging time more than once. When writing a one-off script to
  inspect/edit `beacon.db` directly, either hardcode the real path or invoke it as `npx electron .`
  with the script wired as `main`, not as a bare argument.

## Commands

```sh
npm run dev          # electron-vite dev, hot reload
npm run typecheck     # renderer and main/preload checked independently (separate tsconfig.json / tsconfig.node.json)
npm run lint          # eslint over the whole project
npm test              # vitest, pure logic in src/shared (no Electron needed)
npm run build         # production build into out/
npm run package:win   # build + electron-builder installer for the current OS (also :linux, :mac)
```

`better-sqlite3` 13+ ships prebuilt N-API binaries, so an Electron bump no longer needs a native
rebuild. Electron 45 has no install script: its binary downloads on first run, or explicitly with
`npx install-electron`.

## Verification expectations

This environment cannot directly click around the UI, but it is not limited to "read the code and
hope" either — two mechanical techniques have caught real bugs that pure code review missed, and
should be reached for again before claiming something visual/gestural is fixed:

- **Real screenshots**: a temporary `webContents.capturePage()` call (main process,
  `did-finish-load` + a short `setTimeout`, env-var-gated, written to a PNG and removed once
  verified) renders the actual window — used to confirm the wallpaper genuinely paints on screen,
  not just that the protocol handler fired without error.
- **Real OS-level drag/hover simulation**: PowerShell + `user32.dll` P/Invoke (`SetCursorPos`,
  `mouse_event`, `GetWindowRect`) can simulate an actual mouse drag and compare the window's
  position before/after — used to prove the `-webkit-app-region: drag` fix actually worked, not
  just that the CSS looked plausible. Two sharp edges found doing this: (1) `SetCursorPos` alone
  teleports the OS cursor but does **not** generate a `WM_MOUSEMOVE` Chromium's renderer listens
  for — a real `mousemove` DOM event needs a small *relative* `mouse_event(MOUSEEVENTF_MOVE, dx,
  dy, ...)` nudge after positioning, or hover-driven effects (like dock magnification) will
  silently never fire even though the cursor visibly moved. (2) `[Microsoft.VisualBasic.
  Interaction]::AppActivate(pid)` can silently fail to bring a background/automation-launched
  window to the foreground if some other app already has focus, in which case a subsequent
  `SendKeys` (e.g. simulating Alt+F4) goes to whichever window actually has focus, not the target —
  it looks like "nothing happened" with no error. `[user32]::SetForegroundWindow(hWnd)` on the
  actual window handle (from `Get-Process`'s `MainWindowHandle`) is the reliable alternative.
- When a visual/behavioral claim can't be confirmed by a screenshot (timing-sensitive, or the
  effect only shows during a transient hover/drag), a **temporary `console.log` inside the actual
  code path**, forwarded to the main process via a `webContents.on('console-message', ...)`
  listener and read from the redirected stdout log, is more reliable than chasing screenshot
  timing — it directly shows the real computed values (e.g. dock magnification's per-icon scale
  array climbing to the expected number as the cursor approaches) rather than hoping a single
  capture lands at the right instant.
- **A full-desktop screenshot is not a reliable way to verify a transparent always-on-top
  window's background.** Whatever app happens to be sitting at those exact screen coordinates
  (another browser, file explorer, even a previous test's own helper window) can make a genuinely
  transparent window look like it has a visible background, or vice versa — several apparent
  "still opaque" results during the chat-bubble work turned out to be exactly this, costing real
  time. The reliable checks: `getComputedStyle(...)` on the relevant elements via
  `executeJavaScript`, and — most conclusively — `webContents.capturePage()` **on the window
  itself** (not the desktop), then inspecting the saved PNG's actual alpha channel at an empty
  pixel (`Bitmap.GetPixel` in PowerShell/`System.Drawing`). That checks the window's own rendering
  directly, independent of whatever else is on screen. If you do need a screenshot-against-a-known-
  backdrop test, the backdrop window must be verified present at those exact coordinates
  *immediately before* the comparison (e.g. sample a pixel inside it) — don't assume it's still
  there or unobscured.

Baseline verification is still `test`/`typecheck`/`lint`/`build` clean, launching the built app and
checking main-process console output for errors, direct SQLite/filesystem inspection for
persistence correctness, and temporary `console.log` instrumentation for *positioning*/*timing*/
*identity* bugs (does this guest process survive a portal move? does this protocol handler
actually fire?). But when a bug report is specifically "X isn't visible" or "X doesn't drag," reach
for the screenshot/drag-simulation techniques above rather than declaring it fixed from code
inspection alone — a real screenshot once caught that a wallpaper "fix" was actually pointing at a
stale debug test-fixture left over from an earlier verification step, something no amount of
re-reading the code would have surfaced (see "Don't leave debug DB writes lying around" below).
Still say plainly when something needs the user's own eyes (visual polish, gesture *feel*, "does
this look calm and premium") instead of claiming it's verified when it isn't — these techniques
confirm correctness, not taste.

**Don't leave debug DB writes lying around.** If you inject test rows directly into
`beacon.db`/`userData` to verify a fix (e.g. a fake wallpaper config), restore the real values
(or note plainly that you can't) before reporting back — it's easy to silently clobber the user's
actual settings and then mistake your own test artifact for a still-broken feature.

## Global rules that do not apply here

Owner decision, 2026-12-21: Beacon does not use a changelog, a roadmap file, a technical memory
notebook, an `.assetignore` or branding headers. Don't create them or offer to. The two hooks that
enforce the notebook and the headers (`check-technical-memory.ps1`, `check-branding-header.ps1`)
exempt this repo by path, so moving the repo means updating that path.
