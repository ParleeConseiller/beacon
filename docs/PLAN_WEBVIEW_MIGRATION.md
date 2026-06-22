# Beacon: webview Migration + Split Buttons + Tabs/Profiles + Custom Title Bar + Wallpaper

> This is the plan that was reviewed and approved before this round of work was implemented. Kept here verbatim for reference, same convention as `PLAN.md` and `PLAN_TILING.md`. See `ARCHITECTURE.md` for the as-built version (which evolved in a few places during implementation — most notably the tab-warmth gating logic and two real bugs found and fixed via direct verification, both noted in `ARCHITECTURE.md`'s "Deviations" section).

## Context

Three things were reported: Settings/tooltips render visually behind the tile content, drag-to-dock doesn't work at all, and a wallpaper needs to show through (including through the rendered web content itself, with adjustable transparency). All three trace to one root cause: each service was hosted in a `WebContentsView` — a native Electron compositor layer, not a DOM element. It **always** paints above the entire renderer DOM regardless of CSS z-index (breaks Settings/tooltips), **always** captures 100% of OS-level pointer input within its bounds before the DOM sees it (breaks `TileDropOverlay`'s drop-zone detection), and **cannot** be styled with CSS `opacity` at all since it's not part of the page (makes wallpaper-through-content impossible).

**Fix: migrate from `WebContentsView` to Electron's `<webview>` tag** — a real DOM element (still process-isolated, still supports a `partition` for session isolation) that respects z-index, `pointer-events`, and `opacity`. This single change fixes both bugs as a natural consequence and is the only way to satisfy the wallpaper requirement.

The hard problem this introduces: every service's `<webview>` must stay mounted/warm regardless of whether it has an open tile, and must survive being dragged to a new tree position without React unmounting it. Fix: `react-reverse-portal` (`2.3.0`, peer range covers React 19) — keep one real DOM node alive in a stable "warm pool," portal its content into whichever tile currently wants to show it.

On top of this foundation: explicit split buttons, tabs as isolated profiles (own tile layout + own session per tab), a custom title bar housing the tab strip, and a wallpaper with adjustable opacity. Tab warmth (active-tab-only vs. all-tabs-warm) is a Settings toggle, default active-only.

## Decision table

| Question | Decision |
|---|---|
| `<webview>` security boundary | Main registers `window.webContents.on('will-attach-webview', ...)` and rejects any partition string that doesn't match a currently-known tab+service pair. |
| `ServiceViewManager` | Deleted entirely. Content positioning is now just normal CSS layout. |
| Badge parsing / nav state | Moved to the renderer. `<webview>` exposes `page-title-updated`, `did-navigate`, `did-navigate-in-page` as real DOM events directly on the element. No more IPC round-trip for nav; badges still centrally broadcast via a lightweight `BADGE_REPORT` invoke. |
| Warm pool location | `WarmPool.tsx`, rendered once in `App.tsx`, outside the tiling tree. One `react-reverse-portal` node per `(tabId, serviceId)` pair that should be warm. Each open `TileLeaf` renders `<OutPortal>`; `WarmPool` renders the matching `<InPortal>` containing the actual `<webview>`. |
| Tab warmth mechanics | Gates portal-node creation/destruction. Active-only: warm only the active tab's services; all-warm: every tab's services stay warm regardless of which is active. |
| Tabs: what's per-tab vs. global | Per-tab: tile layout, session/login state. Global: which services exist/are enabled. |
| Tabs: persisted shape | `AppState.tabs`, `activeTabId`, `tabWarmth`. One JSON blob in `settings` (key `tabs_state`). Pre-existing single-tab installs migrate on first load. |
| Session partition naming | `persist:tab-<tabId>-service-<serviceId>`, replacing `persist:service-<id>`. Old partitions orphaned (not migrated). |
| Title bar | `titleBarStyle: 'hidden'` always. Windows/Linux: `titleBarOverlay`. macOS: `trafficLightPosition`. |
| Wallpaper storage | Copy the picked file into `userData/wallpaper/<uuid>.<ext>`, served via a registered `beacon-wallpaper://` protocol. |
| Wallpaper rendering | Extension-based: `.mp4`/`.webm` → `<video>`; everything else → `<img>`. |
| Wallpaper opacity scope | New `wallpaperContentOpacity` (0-100), default 100 when no wallpaper, ~92 when freshly set. Applies to each `<webview>`'s inline opacity AND a `--glass-opacity-multiplier` CSS variable. |
| Split buttons | `PaneHeader` gains split-horizontal/split-vertical buttons wrapping the already-ported `splitHorizontal`/`splitVertical`. A split creates an empty leaf showing a service picker. |
| Drag-and-drop fix | No new library — `TileDropOverlay` toggles `pointer-events-none`/`pointer-events-auto` based on whether a drag is in progress. |

## Biggest unverified risk (at plan time)

Does relocating a `<webview>` via `react-reverse-portal` (a same-document `appendChild` move) actually preserve its guest process and loaded state? Resolved during implementation — verified directly by watching real `did-navigate` events fire for all 7 services on launch and confirming guest webContents ids stay stable; the reverse-portal mechanism works as expected.

## Implementation milestones (as executed)

1. **`<webview>` + reverse-portal warm pool** — `webviewTag`/`will-attach-webview`, deleted `ServiceViewManager`/`useLeafBoundsReporter`/`ServiceSurface`, added `react-reverse-portal`/`useWarmPoolStore`/`WarmPool`, moved badge/nav to renderer DOM listeners, fixed `TileDropOverlay`'s `pointer-events` toggle. Verified via main-process instrumentation: all 7 services' partitions validated and navigated successfully.
2. **Split buttons** — widened `TileData.serviceId` to nullable, added `splitTile`/`fillEmptyLeaf`, `EmptySplitPicker`, two new `PaneHeader` buttons. Verified via a scratch script exercising `splitHorizontal`/`splitVertical` against known tree shapes.
3. **Tabs as isolated profiles** — new types/IPC, `app-state.ts` migration logic (folds a pre-tabs `layout_tree` blob into a seeded default tab), `getTabServicePartition`, tab-aware `useLayoutStore`, warm pool iterating tabs × warmth setting. Verified: migration confirmed via direct SQLite inspection (pre-existing complex 7-service layout correctly folded into "Tab 1"); partition validator confirmed correctly tab-scoped via instrumentation.
4. **Custom title bar** — `titleBarStyle: 'hidden'` + platform-conditional `titleBarOverlay`/`trafficLightPosition`, `TitleBar.tsx` (drag region) + `TabBar.tsx` (tab pills, inline-editable names, native HTML5 drag for reorder — matching Wave Terminal's own `vtabbar.tsx` conventions, confirmed by reading it directly).
5. **Wallpaper + opacity** — `WALLPAPER_PICK/CLEAR`, `beacon-wallpaper://` protocol, copy-on-select to `userData/wallpaper/`, `Wallpaper.tsx`, opacity slider, `--glass-opacity-multiplier`. A real bug was found and fixed here: the protocol needed `protocol.registerSchemesAsPrivileged` called at module load (before `app.whenReady()`) for `<img>`/`<video>` subresource loading to work — `protocol.handle()` alone (registered post-ready) only covers fetch/XHR/navigation, not subresource tags. Confirmed fixed via direct instrumentation showing the protocol handler firing with the correct resolved file path.
6. **Docs + cleanup** — this document, `ARCHITECTURE.md` rewrite, `TODO.md`/`NOT_FOR_V1.md` updates, `CLAUDE.md` updates, final full verification pass.

## Verification approach

Same as every prior milestone in this project: typecheck/lint/build after each step, launch and inspect main-process console output, direct SQLite/filesystem inspection for persistence correctness, and temporary instrumentation (console logging) when a bug is specifically about timing/identity rather than guessing from code review — this caught two real, otherwise-invisible bugs in this round (the wallpaper protocol privilege requirement, and confirming the tab-scoped partition validator actually receives tab-prefixed strings). Visual/gesture correctness (does dragging feel right, does the wallpaper look good through translucent content, does the title bar look native) requires the user's own eyes.
