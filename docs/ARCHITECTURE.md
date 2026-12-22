# Beacon — As-Built Architecture

This documents how Beacon is actually built. The initial V1 ([`PLAN.md`](PLAN.md)) shipped a
single-active-service, full-bleed cockpit. That was reversed into a Wave-Terminal-style tiling
layout ([`PLAN_TILING.md`](PLAN_TILING.md)). Most recently, the content-hosting mechanism itself
was migrated from `WebContentsView` to Electron's `<webview>` tag, and tabs/profiles, a custom
title bar, and a wallpaper were added ([`PLAN_WEBVIEW_MIGRATION.md`](PLAN_WEBVIEW_MIGRATION.md)) —
prompted by three real bugs (Settings/tooltips rendering behind tile content, drag-to-dock not
working, wallpaper-through-content being impossible) that all traced to the same root cause:
`WebContentsView` is a native compositor layer, not a DOM element, so it always paints above all
renderer DOM regardless of z-index, always captures pointer input before the DOM sees it, and
can't be styled with `opacity` at all. This document describes the current, post-migration state.

## Process model

The main window (`src/main/main-window.ts`) is frameless (`titleBarStyle: 'hidden'`, platform-
conditional `titleBarOverlay`/`trafficLightPosition`) with a custom draggable title bar drawn by
the renderer. Each service is hosted in a real DOM `<webview>` element (`webviewTag: true` in
`webPreferences`), not a separately-positioned native view — content just flows in normal CSS
layout like any other element, which is what makes the rest of this section possible: Settings
dialogs and tooltips render above it via ordinary z-index, drag-and-drop overlays can toggle
`pointer-events` to receive hover/drop events, and `opacity` works for the wallpaper feature.

**No longer just one `BrowserWindow`.** The chat-bubble notification feature (see below) added two
more: a persistent hidden bubble-stack window and an on-demand expand window. Both reuse the exact
same renderer bundle as the main window — there's no second Vite entry point — via a hash-based
route check in `main.tsx` (`#bubble-stack` / `#bubble-expand:<tabId>:<serviceId>`), each rendering
a small dedicated React tree instead of `<App/>`.

**Security boundary.** Since `<webview partition>` is otherwise settable by renderer JS, main
validates every attachment: `registerWebviewSecurity(window)` (`main-window.ts`, exported so the
bubble-expand window — which also hosts a `<webview>` — can register the same check on itself)
checks the requested partition against `getTabServicePartition(tabId, serviceId)` for every
currently-known tab+service pair, rejecting (`event.preventDefault()`) anything else, and forces
`nodeIntegration: false` / `contextIsolation: true` / no preload / no background throttling on
every guest regardless of what was requested.

**Links and popups.** Every `<webview>` carries `allowpopups` so that main sees each request, then
`handleGuestWindows` (`src/main/guest-windows.ts`) asks the pure `decideWindowOpen`
(`src/shared/link-policy.ts`): outside links go to the system browser; sign-in pages, sized popups
and same-service links open as a Beacon window sharing the service's session; anything that isn't
http(s)/mailto/tel is blocked. Popups lead their title with the real host because they have no
address bar, and are destroyed with the main window so quitting still works.

**One copy at a time.** In `index.ts`, `portable-swap.ts`, `portable.ts` (picks the profile folder),
`single-instance.ts` and `portable-update.ts` must stay the first local imports, in that order,
ahead of anything that opens `beacon.db`. The lock is per `userData`, so `npm run dev` exits
immediately while an installed Beacon is running.

**Portable updates.** `scripts/update-portable.ps1` replaces `app` directly when Beacon is closed, and
otherwise leaves the new version in `update`. At its next start Beacon launches `update\Beacon.exe` with
`--replace-portable-app` and exits; that run copies itself over `app` and opens it, or puts the old version
back if it can't. Don't use a PowerShell or cmd helper for this: started from an exiting app it
sometimes never ran.

**Crashed or failed pages** set an entry in `useLoadErrorStore`, which `LoadErrorOverlay` shows over
the tile with a Reload button.

## The warm pool

Electron ends a `<webview>`'s page whenever the element leaves the document, even for a moment, and
`display: none` stops it too. (An earlier version moved pages between tiles with
`react-reverse-portal`, which detaches them: untiled services never ran and dragging a tile reloaded
it.) So pages never move:

- `WarmPool.tsx` renders one `ServiceWebview` per running service, all siblings in one layer inside
  `TileLayout`. `getRunningServices` (`src/shared/running-services.ts`) decides which run, in an order
  that ignores dock and tile order, because reordering siblings would move them in the DOM.
- A tile's body only declares a CSS anchor (`tileAnchorName`); the page is pinned to it with anchor
  positioning, so it follows resizes and drags with no measuring in JS. The layer must come after the
  tiles in the DOM and share their containing block, or the anchors don't resolve.
- Pages without a tile are `visibility: hidden` at full size, and keep running.
- The tiles sit above the pages and are `pointer-events: none` except for their own controls. Anything
  new in a tile that must be clickable needs `pointer-events-auto`. Pages ignore the pointer during a
  drag or resize, otherwise they would swallow it.

**What runs.** In a warm tab, every enabled service with "Keep running in background" on (`preload`),
plus any service that has a tile. `AppState.tabWarmth` picks the warm tabs: `'active-only'` (default)
or `'all-warm'`. When a service stops, `WarmPool` clears its badge, since nothing could update it.

**Start order.** Pages on screen load at once; background pages follow one at a time in dock order
(`getStartedKeys`), each waiting until the started ones finish loading or 5 seconds pass. Opening a
waiting service starts it immediately. Measured signed out with 2 tiles and 7 services, median of 8
launches: tiles ready in 3.3 s, against 5.6 s when everything loaded together.

**Memory** (Windows, signed out, 2026-12-21): the 2 tiled services alone took 573 MB private; all 7
enabled services took 849 MB, about 55 MB more each. Signed-in services will use more.

**Badges and navigation are now renderer-sourced**, not main-sourced. `<webview>` exposes
`page-title-updated`, `did-navigate`, `did-navigate-in-page` as real DOM events directly on the
element (`addEventListener`, not JSX props — an effect in
`ServiceWebview` wires these). Badge counts still get centrally broadcast via a lightweight
`BADGE_REPORT` invoke (renderer → main → `BADGES_UPDATE` broadcast, same shape as before, just
sourced differently) since dock badges need cross-component visibility; nav state
(`useNavStateStore`) is now purely renderer-local with no IPC at all. `PaneHeader`'s back/forward/
reload buttons call `goBack()`/`goForward()`/`reload()` directly on the warm pool's `<webview>`
ref (`useWarmPoolStore.getWebviewRef`) rather than round-tripping through main.

**Reading the count.** `readUnreadCount` (`src/shared/badge-parser.ts`) looks for a leading "(3)" in the
title. Gmail is special: only the inbox list shows the inbox count, and other titles can hold unrelated
numbers, so its title is trusted only when the address says the inbox is open. Otherwise the last count
stands, which also avoids a false notification when returning to the inbox. The title and address are
read together 300 ms after either changes, because they don't change at the same moment.

## Tiling layout

`src/shared/layout-tree.ts` ports the pure tree mechanics from Wave Terminal (n-ary split tree,
tree-edit ops, 9-zone drop-direction geometry) — unchanged by the webview migration, since it's
pure tree math independent of how content is rendered. See `PLAN_TILING.md` for the full port
details.

**Live vs. persisted state.** `useLayoutStore.liveTree` reflects the *active tab's* tree
(`activeTabId` field), mutated synchronously during a drag/resize, committed to main
(`window.beaconAPI.commitLayout(tabId, tree)`) only at gesture boundaries.

**Drag-and-drop now actually works.** The bug: `TileDropOverlay`'s drop target sat at the exact
same screen bounds as the (then-native) view, which captured 100% of pointer input before the DOM
ever saw it — `hover`/`drop` handlers essentially never fired. Fix (now that content is a real DOM
`<webview>`, which respects `pointer-events`): the overlay defaults to `pointer-events-none`
(clicks pass straight through to the page) and only becomes `pointer-events-auto` while
`useLayoutStore.isDragging` is true.

**Split buttons.** `PaneHeader` has explicit split-horizontal/split-vertical buttons
(`useLayoutStore.splitTile`) wrapping the already-ported-but-previously-unused
`splitHorizontal`/`splitVertical`, mirroring Wave's `term:showsplitbuttons` pattern. A split
creates an **empty leaf** (`TileData.serviceId: string | null`) rendering `EmptySplitPicker`
instead of guessing which service belongs there; picking one calls `fillEmptyLeaf`.

**Magnify** is now just CSS/component-tree logic — no special bounds math needed. `TileLayout.tsx`
swaps to rendering only `MagnifyBackdrop` (one full-size `TileLeaf`) instead of the normal grid
while a node is magnified; the other tiles' pages are hidden but keep running. Not persisted (`magnifiedNodeId` cleared on load).

**Open vs. enabled**, unchanged in concept: a tab's `layoutTree` is the sole record of which
services have a tile in that tab. `ServiceConfig.enabled` means "exists,"
independently. Disabling/removing a service strips its tile from *every* tab's tree
(`closeTileForService` in `ipc-handlers.ts` now loops over `appState.getState().tabs`).

## Tabs (isolated profiles)

Each tab is an independent profile: its own `LayoutTreeState` and its own per-service session, so
the same service can be logged into different accounts in different tabs. `AppState.tabs:
TabState[]` + `activeTabId`, persisted as one JSON blob in `settings` (key `tabs_state`) — same
convention as the tiling tree was before tabs existed. Which services *exist* (`ServiceConfig[]`)
stays global, not per-tab, to avoid an N-tabs × M-services settings explosion.

**Migration**: on first load post-upgrade, if no `tabs_state` blob exists but an old single-tree
`layout_tree` blob does, `AppStateStore`'s constructor folds it into one seeded "Tab 1" rather than
discarding it. Verified directly against a real pre-migration database with a complex 7-service
layout — it carried over correctly.

**Session partitions became tab-scoped**: `persist:tab-<tabId>-service-<serviceId>`
(`src/shared/session-partition.ts`), replacing the old `persist:service-<id>`. Old partitions are
orphaned (not migrated — copying `Partitions/` directories main-side for a pre-1.0 app wasn't
worth the risk); existing users re-log-in once per service.

`TabBar.tsx` (tab pills + "+" button, inline-editable names via double-click) intentionally
mirrors Wave Terminal's actual `vtabbar.tsx`/`vtab.tsx` conventions, confirmed by reading them
directly: native HTML5 drag events for reordering (not `react-dnd` — a simple 1D reorder doesn't
need it) and `-webkit-app-region` set via inline `style` rather than a Tailwind class.

Each tab can also carry an optional emoji `icon` (`TabState.icon`, e.g. `"🚀"`) set via a small
Radix `Popover`-based picker (`EmojiPicker.tsx`) anchored to the tab pill — a curated grid of ~32
common emoji, no upload/custom-image path. Persisted in the same `tabs_state` JSON blob as
everything else about a tab, so no schema migration was needed to add it.

## Custom title bar

`titleBarStyle: 'hidden'` always; Windows/Linux get `titleBarOverlay` (OS draws min/max/close in
a reserved region, kept visually transparent so the renderer's own bar shows through); macOS gets
`trafficLightPosition` centered in the same strip height (`TITLE_BAR_HEIGHT_PX` in
`src/shared/ui-constants.ts`, shared between main's overlay height and the renderer's bar height
so they can't drift apart). `TitleBar.tsx` is `-webkit-app-region: drag` with `TabBar`'s
interactive elements marked `no-drag`, and reserves platform-appropriate padding (left for macOS
traffic lights, right for the Windows/Linux overlay box) via a synchronous `window.beaconAPI.platform`.

**Real bug found and fixed here**: the whole window was undraggable. `TabBar.tsx`'s root
container had `no-drag` applied to itself rather than to its individual children. A `flex`
container with no explicit width is still a block-level box that expands to fill its parent, so
that one `no-drag` covered the entire empty space of the title bar, not just the tab pills —
`-webkit-app-region` is inherited, and applying it to a wrapping element rather than the specific
interactive elements silently grabs whatever area that wrapper ends up occupying. Fixed by making
the root `inline-flex` (shrink-wraps to its content) and moving `no-drag` onto each tab pill and
the "+" button individually. Confirmed broken, then confirmed fixed, by simulating a real OS-level
mouse drag (Win32 `SetCursorPos`/`mouse_event` via PowerShell) and checking the window's actual
position before/after — not just code review.

## Wallpaper

User picks a static image (png/jpg/webp/gif — Chromium renders animated webp/gif natively in
`<img>`, no special handling needed) or video (mp4/webm → `<video autoPlay loop muted>`) via
`dialog.showOpenDialog` (`src/main/wallpaper-manager.ts`). The file is **copied** into
`userData/wallpaper/<uuid>.<ext>`, never referenced by its original path (robust against the
source moving/being deleted), and served to the renderer via a registered `beacon-wallpaper://`
protocol rather than a raw `file://` URL.

**Real bug found and fixed here**: `protocol.handle()` registered after `app.whenReady()` is
sufficient for `fetch()`/XHR/navigation, but Chromium would not load the scheme as an `<img>`/
`<video>` subresource src until the scheme was also registered as "privileged"
(`protocol.registerSchemesAsPrivileged({ scheme: 'beacon-wallpaper', privileges: { standard: true,
secure: true, supportFetchAPI: true, stream: true, bypassCSP: true } })`) at **module load time**,
before the app is ready — the same privilege level `file:`/`http(s):` get implicitly. Confirmed
broken, then confirmed fixed, via direct instrumentation showing the protocol handler never even
firing before the change and firing correctly with the right resolved path after it.

**Two more real bugs found and fixed here**:
- `dialog.showOpenDialog(...)` was called without its parent `BrowserWindow`. On a
  frameless/custom-chrome window this can open the native picker behind the main window instead of
  in front of it — easy to read as "nothing happened" when clicking "Choose...". Fixed by changing
  `pickWallpaper()` to take a `window: BrowserWindow` parameter and calling
  `dialog.showOpenDialog(window, {...})`.
- The wallpaper was invisible even when correctly set and served. `App.tsx`'s root wrapper `<div>`
  had an opaque `bg-background`. `Wallpaper.tsx` is `position: fixed` with a negative z-index, but
  paint order for elements in different stacking contexts is not purely z-index-ordered — a later,
  normal-flow sibling's own opaque background still paints over an earlier `fixed`/negative-z
  element regardless of how negative its z-index is. Fixed by making that wrapper's background
  conditional (`bg-transparent` when a wallpaper is set, `bg-background` otherwise).

The dialog-parent fix is based on documented Electron/native-dialog behavior; it hasn't been
visually confirmed here since this environment can't drive a native file picker. The paint-order
fix was confirmed by re-running the wallpaper injection test below with the fix applied and seeing
no errors, but actual on-screen visibility still needs the user's own eyes.

**Opacity** (`wallpaperContentOpacity`, 0-100, default 100/unchanged when no wallpaper, ~92 when
one is freshly set) applies to two things: each `<webview>`'s own inline `opacity` style
(`ServiceWebview.tsx`), and a `--glass-opacity-multiplier` CSS variable (set on `document.documentElement`
via a `useEffect` in `App.tsx` — not a wrapping `<div>`, since Settings/tooltips render through
Radix portals to `document.body`, outside any in-tree wrapper) that the existing `--color-glass*`
tokens' alpha channels multiply by in `index.css` (`calc(55% * var(--glass-opacity-multiplier, 1))`,
etc.) — defaults to `1` (untouched) for anyone who never sets a wallpaper. The Settings UI
explicitly warns that pushing content transparency down can hurt legibility on real sites — it's
an opt-in look, not a default-on effect.

**Fit** (`wallpaperFit`, default `'cover'` — matches the original, only-ever-cover behavior so
nobody's existing wallpaper changes look) maps to `object-cover`/`object-contain`/`object-fill`/
`object-none` on the existing `<img>`/`<video>` for `cover`/`contain`/`stretch`/`center`. `tile`
is the odd one out — `<img>` has no tiling mode at all, so that case swaps to a plain `<div>` with
`backgroundImage`/`backgroundRepeat: repeat` instead. `tile` only makes sense for static images;
selecting it while a video wallpaper is active silently falls back to `cover` (and the Settings UI
disables that button while a video is the active wallpaper, rather than offering a no-op choice).

## Tray & window behavior

`src/main/tray-manager.ts` creates a single `Tray` (reusing `app_icon_small.png`) with a "Show
Beacon" / "Quit" context menu and a left-click toggle. Two independent settings — "minimize to
tray" and "close to tray" — follow the same direct-settings pattern as `autostart`/`always_on_top`
(not the `AppState` broadcast; nothing else needs to react to them), checked directly inside
`main-window.ts`'s `'minimize'`/`'close'` handlers. `'minimize'` isn't a cancelable Electron event
(no `preventDefault`) — by the time it fires the OS has already minimized the window, so "to tray"
there just means immediately `hide()`-ing it afterward rather than actually preventing anything.

`isAppQuitting()` (`tray-manager.ts`) is set only by the tray's own "Quit" menu item — without it,
close-to-tray would make the app unquittable, since every close would be intercepted forever.

## App icon & app menu

The app icon lives at the repo's top-level `assets/` (not under `src/`) as `app_icon.ico` (Windows
installer/exe icon), `app_icon.png` (mac/linux installer icon + the in-app About dialog), and
`app_icon_small.png` (the dock button). `electron-builder.yml` points `win.icon`/`mac.icon`/
`linux.icon` at these files directly and ships the whole `assets/` folder via `extraResources` so
it's also available at runtime outside the asar (`process.resourcesPath`); `main-window.ts`'s
`BrowserWindow` `icon` option resolves the same folder via a dev-vs-packaged path helper, mirroring
how `preload` is already resolved.

**Real bug found and fixed here**: importing the two PNGs into the renderer via a plain relative
`import` crashed the entire app with `Uncaught ReferenceError: Cannot access 'URL' before
initialization` — a blank window with nothing rendered. Root cause: Vite's codegen for any
imported asset over the inline-size threshold emits `new URL(asset, import.meta.url).href`, and
this project's Rollup output bundles everything into one shared module scope; `react-dnd`'s
`NativeTypes` module declares its own unrelated top-level `const URL = "__NATIVE_URL__"` (just a
string constant, not the global), which shadows the real global `URL` constructor for the *entire*
bundle once flattened. Since that `const` is declared later in the bundle than the icon import's
`new URL(...)` call, referencing `URL` anywhere earlier hits its temporal dead zone. This isn't
specific to these two assets — **any** renderer code path that triggers Vite's `new URL(...)`
asset codegen (any non-inlined imported binary asset) will hit the same crash as long as
`react-dnd` is a dependency. Fixed by importing both PNGs with Vite's `?inline` query suffix
(`import x from '../../../../assets/app_icon.png?inline'`), which forces a base64 data-URI instead
of the colliding `new URL()` codegen, regardless of file size. If a future asset needs the
hashed-file (not inlined) treatment, this collision will resurface — inline it, don't fight it.

The dock's old static "B" badge is now `AppMenuButton.tsx`, rendering the real icon as a
`Popover` trigger (same primitive as the tab `EmojiPicker`), opening a small menu: Settings,
Always on Top, About Beacon. "About" (`AboutDialog.tsx`) reuses the `Dialog` primitive and shows
the app icon, version (via a new `APP_GET_VERSION` IPC call to `app.getVersion()`), and credits.

**Always on Top is a direct OS/window flag, not part of the broadcast `AppState`** — it follows
the pre-existing `autostart` pattern (`SETTINGS_GET_AUTOSTART`/`SETTINGS_SET_AUTOSTART`) rather
than the heavier `AppStateStore`-broadcast pattern used for `dockCollapsed`: the IPC handler (which
already has the `BrowserWindow` instance) calls `window.setAlwaysOnTop(flag)` directly and persists
via the generic `settings` table (`always_on_top`); `main-window.ts` re-applies the persisted value
on every window creation so it survives a restart. No new `AppState` field, no broadcast — nothing
else in the renderer needs to react to this setting changing.

## Per-service zoom & user-agent

`ServiceConfig` gained three optional fields: `zoomFactor` (0.5–2, default unset = 1),
`userAgentMode` (`'default' | 'desktop' | 'mobile-android' | 'mobile-ios' | 'custom'`), and
`customUserAgent`. Since `services` is a column-per-field SQLite table (not a JSON blob), adding
these required an actual schema change for installs that predate this feature — `database.ts` runs
a small `addColumnIfMissing` migration (`PRAGMA table_info` + `ALTER TABLE ... ADD COLUMN` for each
new column) right after the existing `CREATE TABLE IF NOT EXISTS`, since the latter is a no-op
against a table that already exists. `schema.ts`'s `CREATE TABLE` also lists the columns directly
so brand-new installs get them with no migration needed (the migration becomes a no-op for them).

Per-service controls live in a `Popover` (`ServiceAdvancedPopover.tsx`) behind a new icon button on
each row in the Services list, rather than inline — keeps the existing compact row layout intact
across every service. Resolving a service's actual user-agent string is a pure function
(`src/shared/user-agents.ts`'s `resolveUserAgent`); the presets are static, hand-picked browser UA
strings with no `Electron/x.x.x` token (that token is what makes some sites, e.g. WhatsApp Web,
show an "unsupported/outdated browser" warning regardless of the real underlying Chromium version —
picking the "Desktop Chrome" preset clears it).

The "Default" identity is Electron's own minus the `beacon/x.y.z` token (`src/main/user-agent.ts`), which
made WhatsApp intermittently refuse to load. Only packaged builds have that token, so a site's reaction to
the default identity must be checked in the packaged app.

Zoom and user-agent are applied differently to an already-warm `<webview>`, because they have
different live-update characteristics:
- **Zoom** applies instantly via `webview.setZoomFactor()`, called once on `dom-ready` for the
  initial value and again (via an effect in `ServiceWebview.tsx`) whenever the setting changes — no reload needed.
- **User-agent** is set via the `useragent` JSX attribute, which only takes effect on the guest's
  *initial* attach. There's no reliable API to reset an already-attached guest back to Electron's
  own default UA once overridden (`webContents.setUserAgent('')` does not mean "use the default" —
  it sets the UA to a literal empty string). So a UA setting change instead tears down and
  recreates that `<webview>` (the user agent is part of its React `key`), forcing a clean re-attach with the new
  `useragent` value from the JSX. The Settings popover tells the user this reloads the service.

## Per-service icon colors & dock hover magnification

**Real constraint found here, not from the user**: dock/service icons were rendered as
`<img src={dataURI}>` (`SERVICE_ICONS` in `assets/services/index.ts`). An `<img>` loading an SVG
renders it in an *isolated document* — neither `currentColor` nor CSS custom properties from the
host page can reach inside it. That made per-service color customization flatly impossible with
the old rendering approach (and meant the dock icon's existing `text-muted-foreground`/
`text-foreground` classes were never actually tinting anything — a pre-existing, invisible
non-issue, fixed as a side effect). Fix: render icons as **inline SVG** instead — `assets/services/
raw.ts` imports all 15 SVGs via Vite's built-in `?raw` suffix (raw markup string, not a URL), and
`ServiceIcon.tsx` injects that markup via `dangerouslySetInnerHTML` inside a `<span>` carrying two
CSS custom properties (`--service-icon-border`, `--service-icon-internal`) as inline `style`. The
15 source `.svg` files were edited once, mechanically, replacing every hardcoded `stroke=
"currentColor"` → `stroke="var(--service-icon-border, currentColor)"` and `fill="currentColor"` →
`fill="var(--service-icon-internal, currentColor)"` — a duotone scheme (outline color vs. filled-
shape color), confirmed with the user up front rather than guessed. `DockIcon.tsx` and
`ServiceListItem.tsx` both switched from `SERVICE_ICONS`/`<img>` to `<ServiceIcon>`; the *other*
three places that render a service icon (`AddServiceForm.tsx`'s picker, `EmptySplitPicker.tsx`,
`PaneHeader.tsx`) deliberately still use the old `<img>`/`SERVICE_ICONS` path — they don't need
per-service coloring, and leaving them alone means zero behavior change there.

`ServiceConfig.iconBorderColor`/`iconInternalColor` (hex strings, optional) follow the same
column-per-field + `addColumnIfMissing` migration convention as `zoomFactor`/`userAgentMode`. Set
via two native `<input type="color">` elements in `ServiceAdvancedPopover.tsx` — deliberately not a
custom color-picker component; the browser's own picker is sufficient for "pick a hex color" and
needed no new dependency.

**Dock hover magnification** (`useDockMagnify.ts`) is a from-scratch macOS-dock clone: on
`mousemove` over the icon column, each icon's *measured* `getBoundingClientRect()` center (not its
index — this stays correct regardless of icon size/spacing) feeds a Gaussian falloff
(`1 + intensity·e^(−distance²/2σ²)`) producing a `transform: scale(...)` per icon, with neighbors
getting a smaller bump as distance increases. `dockHoverMagnify` (default `true`) and
`dockHoverMagnifyIntensity` (0–100, default 50) live in the `AppState` broadcast, like
`dockCollapsed`, since `GeneralSettingsTab` needs to read/edit the live value. Verified by logging
the computed scale array while scripting real OS-level mouse movement across the dock (same
PowerShell/`user32.dll` technique used for the drag-gesture and tray tests) — a screenshot timed
against a one-shot mouse teleport proved unreliable (see "Verification expectations" in
`CLAUDE.md`) because `SetCursorPos` alone doesn't generate the `WM_MOUSEMOVE` Chromium listens
for; small relative `mouse_event` deltas after positioning do.

## Chat-bubble notifications (the flagship feature)

Mimics Android "chat bubbles"/Messenger "chat heads": a small always-on-top icon appears when a
service gets a new message, and clicking it pops open a real mini-browser of that service right
next to it. Two scope decisions made with the user up front, because the obvious literal reading
of "chat bubbles" overpromises:
- **Trigger is the existing per-service unread *count* increasing**, not message content. Beacon
  has no generic, non-fragile way to read a sender/message preview out of arbitrary third-party
  DOMs (WhatsApp Web, Messenger, etc.) — that would mean per-site scraping that breaks on every
  redesign. The bubble shows the service's icon; clicking it opens the *real* service to actually
  read/reply, which is what makes this still useful without needing that scraping at all.
- **One shared, draggable bubble stack** (Messenger-style), not independent per-service bubbles.

### Multi-window architecture (`src/main/notification-bubbles.ts`)

- **Stack window**: created once at startup (`createBubbleStackWindow`), `frame: false,
  transparent: true, alwaysOnTop: true, skipTaskbar: true`, kept hidden until there's at least one
  bubble. Deliberately sized to exactly fit the stack's own bounding box rather than being a
  full-screen click-through overlay — that sidesteps `setIgnoreMouseEvents` region juggling
  entirely, since the whole (small) window simply *is* the clickable stack. Dragging is handled
  natively by `-webkit-app-region: drag` on the renderer's wrapper `<div>` (each bubble button
  marked `no-drag`, same inherited-region gotcha and fix as the main `TitleBar`/`TabBar`) — no IPC
  needed for the drag itself; only the *resulting* position needs to be persisted, done via the
  window's own `'moved'` event (debounced, same pattern as `main-window.ts`'s bounds-saving).
  Default position anchors the stack's bottom-right corner to the primary display's corner, so it
  grows *upward* as bubbles stack up instead of drifting off-screen; once the user drags it, its
  literal position is preserved instead.
- **Expand window**: created fresh per bubble click (`openExpandWindow`), positioned beside
  wherever the stack currently is (left or right, whichever side has more room), with a real
  `<webview>` reusing the **same session partition** the service already uses in the active tab —
  so it opens already logged in, no separate auth flow. `registerWebviewSecurity()` is registered
  on it too (see "Process model" above). Closes itself on its own `'blur'` event — that's the
  entire "click outside to dismiss" behavior, no click-tracking needed.
- Both windows load the *same* `index.html`/bundle as the main window, routed by a hash fragment
  parsed in `main.tsx` (`#bubble-stack`, `#bubble-expand:<tabId>:<serviceId>`) rather than a second
  Vite build entry — simpler for two small, occasional-use windows.

**Bubble appearance**: the button itself has no background (`bg-transparent`) so only the
`ServiceIcon` glyph is visible, with a `drop-shadow` filter for contrast against any backdrop —
but that alone wasn't enough. `index.css`'s `body` rule paints a solid `background-color` +
gradient on *every* window that loads this bundle (fine for the main window; this window is
`transparent: true`), so `BubbleStack.tsx` explicitly overrides `document.documentElement.style.
background`/`document.body.style.background` to `'transparent'` in a mount effect — that body
paint was the actual "flat ugly stamp," not the button. The `BrowserWindow` itself also must not
set an explicit `backgroundColor` (not even `'#00000000'`) alongside `transparent: true`, and needs
`hasShadow: false` — otherwise Windows can render a visible halo/tint around the window. **Verifying
this was surprisingly hard**: a full-desktop screenshot is not a reliable test, because *other*
windows (browsers, file explorers, even a previous test's own "verify transparency" window) can be
sitting at the exact pixel coordinates being inspected without it being obvious from the image
alone — several apparent "still has a gray background" results turned out to be exactly this. The
techniques that actually settled it: (1) inspecting `getComputedStyle` on `html`/`body`/the button
directly via `executeJavaScript`, and (2) `capturePage()`-ing the bubble window *itself* (not the
desktop) and checking the saved PNG's actual alpha channel at an empty pixel — both confirm true
per-pixel transparency independent of whatever happens to be behind the window on screen.

**Click reliability**: the expand window's "close on blur" listener is now armed only ~250ms after
the window's *first* focus, not immediately on creation — attaching a `<webview>` can cause a
brief, spurious blur/focus blip right at creation that has nothing to do with the user clicking
away, which could otherwise close the window before it's even visible. Confirmed working via a
*real* simulated OS mouse click (not a synthetic `executeJavaScript` call, which never exercises a
genuine focus transition) landing on the actual bubble button, observed to open and stay open.

**Real bug found and fixed here**: the stack window is created once and kept alive (hidden)
indefinitely, which meant Electron's `'window-all-closed'` event would *never* fire after the main
window closed (with close-to-tray off) — the app would silently keep running invisibly instead of
quitting like it always did. Fixed by `destroyBubbleWindows()` (`notification-bubbles.ts`), called
from `main-window.ts`'s `'close'` handler whenever the close is allowed to actually proceed (i.e.
not intercepted for tray). Confirmed broken, then confirmed fixed, by checking the real OS process
list before/after a real Alt+F4 — not just code review (and confirmed an actual gotcha mid-way:
`AppActivate`-by-PID can silently fail to bring a background window to the foreground if another
app already has it, sending the keystroke nowhere useful; `SetForegroundWindow` on the actual
window handle is the reliable way).

### Trigger plumbing

`AppStateStore.setBadgeCount` (`app-state.ts`) now compares against the previous count; on an
*increase* (gated by the master `notificationsBubbleEnabled` setting and the service's own
`notificationsEnabled !== false`), it fires a new `subscribeNotifications` listener set — same
shape as the pre-existing `subscribeBadges`, just a different predicate. `notification-bubbles.ts`
subscribes to this in `index.ts` and calls `addOrBumpNotification(serviceId)`, which adds a new
bubble or bumps an existing one's `bumpCount` (so the stack UI can replay its pop animation for a
repeat notification on an already-shown bubble) and pushes the whole list to the stack window over
its own `BUBBLES_UPDATE` channel — deliberately *not* part of the `AppState` broadcast, same
reasoning as `BADGES_UPDATE` being separate: this is ephemeral, never persisted, and only the
stack window cares about it. Consistent with the pre-existing, already-documented limitation that
badges aren't tab-scoped (`TODO.md`) — notifications use the same bare-`serviceId` model.

### Sound

No bundled audio asset — there was nothing suitable to source or fabricate for this. The default
sound is a short two-tone "pop" **synthesized at runtime via the Web Audio API**
(`src/renderer/lib/notification-sound.ts`, a couple of `OscillatorNode`s, ~160ms, no file at all).
`notificationsSound: 'default' | 'none' | 'custom'` plus an optional custom upload
(`notificationsCustomSound`) reuses the exact copy-into-`userData` + custom-protocol pattern
already built for the wallpaper feature (`notification-sound-manager.ts` mirrors
`wallpaper-manager.ts`, serving via `beacon-sound://` the same way `beacon-wallpaper://` works).
Sound actually plays from inside the **stack window's** renderer (`BubbleStack.tsx`, comparing each
incoming bubble's `bumpCount` against what it last saw) — not from main — since only a renderer
context can use the Web Audio API or an `<audio>` element at all.

**Real bug found here, the hard way**: adding `notification-sound-manager.ts`'s own
`protocol.registerSchemesAsPrivileged([{ scheme: 'beacon-sound', ... }])` call alongside
`wallpaper-manager.ts`'s pre-existing identical-shaped call for `beacon-wallpaper` **completely
broke the wallpaper** — not a partial regression, total: the `<img>` request started failing the
page's `img-src` CSP instead of being exempted by `bypassCSP`, with no other symptom. Electron's
`protocol.registerSchemesAsPrivileged` does not safely merge across multiple calls from different
modules — the second call's scheme list silently replaced the first's privileges instead of adding
to them. Fixed by moving every custom-scheme registration into one `src/main/protocols.ts`,
imported (for its side effect) by both `wallpaper-manager.ts` and `notification-sound-manager.ts`
— ES module caching means the actual `registerSchemesAsPrivileged([...])` call still only runs
once, with the combined list, regardless of which manager imports it first. **If a third custom
protocol is ever added, register it in `protocols.ts`, not as a new standalone call** — that's
exactly the mistake that caused this.

### What was verified here vs. what needs the user's own eyes/ears

Verified mechanically, end-to-end, including with a *real* webview (not just synthetic test data):
a manufactured badge increase correctly spawned a bubble with the right icon (and, organically, a
real already-loaded Instagram tab's own title change did the same thing unprompted — a stronger
signal than the synthetic test alone); clicking a bubble opened the expand window with a real,
correctly-partitioned `<webview>` showing the actual service; losing focus closed that window
(window count dropped from 3 to 2). **Not verifiable from here**: whether the synthesized chime is
actually audible/pleasant, and final aesthetic judgment on the bubble entry animation — stated
plainly rather than claimed.

## State ownership

`src/main/app-state.ts` is the single source of truth. The renderer never mutates state
directly — UI actions call into `window.beaconAPI.*`, which sends IPC to main; main mutates
`AppStateStore`, persists to SQLite, and broadcasts the new `AppState` over `app-state:broadcast`.
Renderer Zustand stores (`useServicesStore`, `useUiStore`, `useBadgeStore`, `useLayoutStore`,
`useTabsStore`, `useWallpaperStore`, `useNavStateStore`, `useWarmPoolStore`) are reactive caches of
that broadcast (`useLayoutStore` is also the live write surface during a gesture; `useWarmPoolStore`
and `useNavStateStore` are purely renderer-local, never synced from main at all).

## Session isolation & notifications

Each (tab, service) pair gets `getTabServicePartition(tabId, serviceId)` →
`persist:tab-<tabId>-service-<serviceId>` (`src/main/session-manager.ts` still owns
`configureSessionPermissions`, called from the `will-attach-webview` validator), so cookies/storage
never leak between services *or* between tabs of the same service, and logins persist
automatically. `notifications` is always granted, mic/camera only when
the service's `mediaEnabled` switch is on *and* the request comes from the service's own site
(`isSameService`), and everything else is denied.

Unread badge counts are parsed from `document.title` via a per-service regex
(`src/shared/badge-parser.ts` — moved from `src/main/` since the renderer calls it directly now,
default `^\(([0-9]+)\)`, overridable per service via `badgeTitleRegex`).

## Persistence

`better-sqlite3` at `app.getPath('userData')/beacon.db`, two tables:

- `services` — full `ServiceConfig` rows, including `zoom_factor`/`user_agent_mode`/
  `custom_user_agent`/`icon_border_color`/`icon_internal_color`/`notifications_enabled` (each added
  via an `ALTER TABLE` migration for pre-existing installs — see the sections above).
- `settings` — generic key/JSON-value rows: `window_bounds`, `dock_collapsed`, `tabs_state` (tab
  list + active tab, each tab's layout tree), `tab_warmth`, `wallpaper`, `wallpaper_content_opacity`,
  `wallpaper_fit`, `always_on_top`, `minimize_to_tray`, `close_to_tray`, `dock_hover_magnify`,
  `dock_hover_magnify_intensity`, `notifications_bubble_enabled`, `notifications_sound`,
  `notifications_custom_sound`, `notifications_bubble_position`. The pre-tabs `layout_tree` key is
  left as harmless dead data after migration, never written again.

`DEFAULT_SERVICES` (`src/shared/default-services.ts`) now has 14 entries (the original 7, plus
Slack, Discord, Instagram, X, LinkedIn, Outlook, Teams — added disabled by default so a
fresh install doesn't suddenly preload 8 more guest processes nobody asked for; enable per-service
in Settings). For an install that already has a populated `services` table,
`seedMissingDefaultServices` (`src/main/db/repository.ts`) runs alongside the existing
empty-table `seedServicesIfEmpty` and additively inserts any default whose `id` isn't already
present — it never touches a row the user already has, so existing edits/enabled-state survive
an upgrade untouched.

## Visual design: frosted-glass surfaces

Unchanged recipe from the tiling-pivot doc (see `PLAN_TILING.md`'s context) — translucent fills +
soft light borders + `backdrop-filter` blur, now also modulated by `--glass-opacity-multiplier`
for the wallpaper feature (see above), defaulting to `1` (no change) otherwise.

## Deviations from the webview-migration plan

- **Tab warmth gating was corrected during implementation.** The original plan text gated warmth
  by "has an open tile," which would have silently regressed the "always warm regardless of
  whether it's tiled" principle established since the very first phase of this project (a service
  with no current tile would stop receiving badge updates even in the active tab). Implemented
  instead as: warmth gated by `enabled && preload` only, with the tab-warmth setting controlling
  *which tabs* get that treatment, not whether tile-presence matters within a tab.
- **Editing an already-open custom service's URL now actually hot-reloads it** — a `<webview>`'s
  `src` attribute is reactive (Electron navigates the guest when it changes), unlike the old
  `WebContentsView`, which needed an explicit `destroyView`/`createView` cycle. This silently fixes
  a gap that was previously documented as a known limitation.
- **`protocol.registerSchemesAsPrivileged` requirement** for the wallpaper protocol — see
  "Wallpaper" above; not anticipated in the plan, found via direct testing.

## Known gaps / follow-ups

- **Dock icons are placeholder glyphs, Inter isn't self-hosted** — unchanged from before this round
  of work; see `TODO.md`.
- **macOS and Linux remain entirely untested**, now including the new title bar
  (`trafficLightPosition`), wallpaper, app icon, tray, and chat-bubble features — only Windows has
  been built and smoke-tested. `mac.icon` points at a `.png`, not a real `.icns`; electron-builder's
  png→icns conversion has not been exercised since builds only happen on Windows so far. The tray
  icon is a plain PNG too — macOS's auto-dark-mode-adapting "template image" convention isn't used.
- **The iOS user-agent preset is a fixed string**; the Chrome ones follow the running engine.
- **The notification bubble stack can grow off the top of the screen** if enough services notify
  at once on a short display — it only grows upward from a fixed bottom anchor, no wraparound or
  max-height/scroll handling.
- **The synthesized notification chime's audibility/pleasantness was never confirmed** — this
  environment can run the code path but can't listen to the result.
- **Badges/nav state are not tab-scoped at the store level** — `useBadgeStore`/`useNavStateStore`
  are keyed by bare `serviceId`. Under `'all-warm'` with the same service open in two tabs
  simultaneously, whichever tab's `<webview>` fires last "wins" the shared badge/nav display. A
  reasonable, simple default for V1 — not a crash risk, just a known imprecision flagged rather
  than silently accepted.
- **Dragging a magnified tile** still works as a tree operation even though the rest of the grid
  is hidden — unchanged minor rough edge, see `NOT_FOR_V1.md`.
- **Automated tests cover only `src/shared/`** (`npm test`). Everything else means `typecheck`/`lint`/`build`, scratch
  scripts for pure logic, direct SQLite/filesystem inspection, and main-process console
  instrumentation for anything timing/identity-sensitive — not an automated suite, and not actual
  visual/gesture confirmation (does the title bar look native, does the wallpaper look good
  through translucent content, does drag-to-dock feel right) — that needs the user's own eyes.
