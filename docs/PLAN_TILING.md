# Beacon: Wave-Terminal-Style Drag-to-Dock Tiling Layout — Implementation Plan

> This is the plan that was reviewed and approved before the tiling-layout pivot was implemented. Kept here verbatim for reference, same convention as `PLAN.md`. See `ARCHITECTURE.md`'s "Tiling layout" section for the as-built version (which may have evolved slightly during implementation — that section is the source of truth for "what is actually built").

## Context

Beacon currently shows exactly one active service at a time (full-bleed, no browser chrome) — a deliberate "communication cockpit, not a workspace manager" decision from the original brief. The user saw Wave Terminal screenshots (multiple simultaneously-visible, draggable, dockable, resizable webview panes, each with a browser-style header) and explicitly asked to replicate that, after being warned this reverses "not a browser" / "not a workspace manager." User chose **full tiling engine** when given the choice between that, a lightweight split-view, or a visual-only restyle. This plan implements the full pivot.

Researched in depth already (treat as established): Wave's tiling engine lives in `D:\DEV\waveterm\frontend\layout\lib\` — an n-ary split-tree (`layoutNode.ts`/`layoutTree.ts`, ~800 lines of pure, dependency-free tree ops) driving a `react-dnd`-based `TileLayout.tsx` (9-zone drop detection via `determineDropDirection`) and a 1584-line Jotai/Go-backend-coupled `layoutModel.ts` we are explicitly **not** porting — its state/orchestration role is reimplemented with Zustand to match Beacon's existing stack. Per-pane browser chrome lives in `blockframe-header.tsx` (back/forward/refresh/URL/gear/magnify/close).

Beacon's current architecture (all already built — see `ARCHITECTURE.md`): `ServiceViewManager` (`src/main/service-view-manager.ts`) holds one persistent isolated `WebContentsView` per service, currently with one "active" view at real bounds and the rest parked off-screen. `AppStateStore` (`src/main/app-state.ts`) is the sole source of truth, persisted via `src/main/db/repository.ts` (better-sqlite3), broadcast to renderer Zustand stores over IPC defined once in `src/shared/ipc-channels.ts`/`types.ts`. The renderer never mutates state directly — it calls `window.beaconAPI.*` (preload bridge) which round-trips through main. `ServiceViewport.tsx` + `useViewportBoundsReporter.ts` is today's single-view bounds-sync mechanism (ResizeObserver → IPC → `WebContentsView.setBounds`) — this generalizes to N simultaneous views.

## Key architectural decisions

| Question | Decision |
|---|---|
| Where does the tree live (persisted)? | Main process, in `AppStateStore`, one JSON blob in the existing `settings` table (key `layout_tree`) — matches how everything else (window bounds, dock-collapsed) is already persisted. |
| Where does the tree live *during* a drag/resize? | Renderer-local Zustand store (`useLayoutStore`), a working copy mutated synchronously per mousemove using ported tree-ops. Main isn't touched mid-gesture — only on commit (mirrors how `viewport:bounds-update` is already continuous/uncommitted while discrete actions like switching are committed). |
| Live leaf-bounds sync to main | New high-frequency channel `LAYOUT_BOUNDS_UPDATE` (`ipcRenderer.send`, fire-and-forget), payload `Array<{serviceId, bounds}>`, rAF-throttled. Repositions native views only; never persists. |
| Persisted commit | `LAYOUT_COMMIT` (invoke) on gesture end (resize-end, drop, tile open/close, magnify toggle) → `AppStateStore.setLayoutTree()` → SQLite → broadcast back via existing `APP_STATE_BROADCAST` (tree becomes a field on `AppState`). |
| `ServiceViewManager` API | `switchTo`/`setActive`/`updateBounds` retired entirely, replaced by one `applyLayout(visibleBounds: Map<string, ViewportBounds>)`: every view either gets the bounds in the map or is parked off-screen. |
| Drag-and-drop library | `react-dnd` + `react-dnd-html5-backend` (new deps) — same approach Wave validates, avoids hand-rolling 9-zone pointer math. |
| Tree ops | Ported near-verbatim from Wave's `layoutNode.ts`/`layoutTree.ts`/`utils.ts` into `src/shared/layout-tree.ts` — pure, framework-agnostic, no Jotai/React. |
| "Open" vs "enabled" | New `AppState.layoutTree` (nullable root) is the sole record of which services have a tile ("open"). `ServiceConfig.enabled` still means "view exists and is warm." Disabling a service force-removes its tile too. |
| Magnify | Stored on the live tree (`magnifiedNodeId`), **not persisted** — reset on load. Tree shape/sizes persist; magnify is a transient view state. |
| Focus | `focusedServiceId`, renderer-only, not synced to main except to decide where a dock-click inserts a new tile. |
| Per-pane header | One fixed-shape header (Beacon has only one "kind" of pane, unlike Wave's pluggable view-type system) — icon/name, back/forward/reload, read-only URL, gear (opens existing Settings dialog, scoped), magnify, close. |

## Critical technical risk (resolved at the multi-view milestone)

`WebContentsView`s are separate native compositor layers, always painted above all renderer DOM — so a `backdrop-filter: blur()` scrim for "magnify" can never visually blur *other open services'* native views the way it blurs DOM content. **Resolution:** magnify is a special case of `applyLayout` itself — when a node is magnified, `visibleBounds` contains only that one service (scaled to fill the container); every other currently-open tile's view is parked off-screen exactly as if its tile were closed, while its tree position is preserved so un-magnify restores it. The backdrop blur then only needs to dim empty space, not other services' content.

Two smaller risks resolved empirically during implementation rather than guessed: (1) Wave's `deleteNode` doesn't auto-`balanceNode` after removing a child — Beacon's port calls `balanceNode` explicitly so a 2→1-child collapse doesn't leave a pointless single-child wrapper (verified via scratch test: 3→2→1 leaf deletions). (2) `size` is a relative weight normalized by `totalChildrenSize`, not a literal 0-100 percentage — `resizeNode`'s validation was changed from Wave's `0 <= size <= 100` to just `size > 0`, since the upper bound isn't a real invariant of the data structure here.

## New dependencies

`react-dnd` + `react-dnd-html5-backend`, pinned to `^16.0.1` (verified compatible with React 19's open peer range at implementation time via `npm view react-dnd peerDependencies`). No other new deps: tree ops are hand-ported, tiling UI uses existing Tailwind/Motion/Radix/lucide-react.

## Shared types & IPC (`src/shared/`)

New types in `types.ts`: `FlexDirection`, `TileData { serviceId }`, `LayoutNode { id, data?, children?, flexDirection, size }`, `LayoutTreeState { rootNode: LayoutNode | null, focusedNodeId?, magnifiedNodeId? }`, `LeafBoundsEntry { serviceId, bounds }`, `ServiceNavState { url, canGoBack, canGoForward }`. `AppState` gains `layoutTree: LayoutTreeState`; `activeServiceId` was deleted outright when the dock cut over (pre-release app, no back-compat shim needed).

New channels in `ipc-channels.ts`: `LAYOUT_BOUNDS_UPDATE` (send, high-frequency), `LAYOUT_COMMIT` (invoke), `LAYOUT_OPEN_SERVICE` (invoke — safety net to warm a view that was enabled but never preloaded, NOT used for tree mutation, which always happens renderer-side), `SERVICE_NAV_BACK`/`SERVICE_NAV_FORWARD`/`SERVICE_NAV_RELOAD` (send), `SERVICE_NAV_STATE_UPDATE` (main→renderer, own channel like `BADGES_UPDATE`, not folded into the full state broadcast). `SERVICE_SWITCH` and `VIEWPORT_BOUNDS_UPDATE` were deleted.

New `src/shared/layout-tree.ts`: ported pure ops (node-level, tree-level, geometry) plus new helpers not present in Wave's code (`computeLeafRects`, `findLeafByServiceId`, `countLeaves`) since Wave's pixel-geometry math lives inside the 1584-line model file that wasn't ported.

## Main process changes

`service-view-manager.ts`: `switchTo`/`setActive`/`updateBounds` replaced by `applyLayout(visibleBounds)`; added `goBack`/`goForward`/`reload` and nav-state listeners (`did-navigate`/`did-navigate-in-page` → `webContents.navigationHistory`). `app-state.ts`: added `layoutTree` field + `setLayoutTree` mutator. `ipc-handlers.ts`: wired the new channels; `SERVICE_UPDATE`'s disable branch and `SERVICE_REMOVE` both now strip the service's tile from the tree (`closeTileForService` helper) in addition to destroying the view. `index.ts`: dropped the startup `setActive` call — `applyLayout` is driven entirely by the renderer's first bounds report after mount.

## Renderer changes

`useLayoutStore.ts` (new): the renderer-local live tree + transient gesture/focus/magnify state, with `openService`/`closeTile`/`focusTile`/`toggleMagnify` and `begin/live/end` pairs for resize and drag. `useLeafBoundsReporter.ts` (new, replaces `useViewportBoundsReporter.ts`): one container-level `ResizeObserver`, recomputes all leaf rects via `computeLeafRects`, rAF-throttled batch report — with the magnify special case described above. New `components/tiling/` directory: `TileLayout`, `TileNode` (recursive flex renderer), `TileLeaf`, `ServiceSurface`, `TileDropOverlay`, `DropZonePreview`, `ResizeHandle`, `MagnifyBackdrop`, `PaneHeader`, `EmptyGridPlaceholder`, `dnd-item-types.ts`. Dock click handler became `openService` (open-or-focus) instead of `switchService` (replace); "active" highlight became "focused tile" instead of "the one visible view." New `useNavStateStore.ts` for per-service nav state, wired into `useMainProcessSync.ts`.

## Settings interaction

"Close tile" only touches the layout tree (view stays warm, badges keep updating). "Disable"/"remove" destroy the view *and* strip any open tile. "Re-enable" only rewarms the view — doesn't auto-reopen a tile.

## Implementation milestones (as executed)

1. **Tree model** — types + `layout-tree.ts` port + helpers, verified via a throwaway scratch script (`npx tsx`) exercising insert/delete/balance/`computeLeafRects` against known geometry before any UI existed.
2. **Static tile rendering** — `TileLayout`/`TileNode`/`TileLeaf`/`ServiceSurface`/`EmptyGridPlaceholder`, `useLayoutStore` (local-only mutations, nothing persisted yet), `useLeafBoundsReporter`. Renderer-only, isolated from main-process changes.
3. **Drag-to-dock + resize** — `react-dnd` added; `TileDropOverlay`/`DropZonePreview`/`ResizeHandle`; live drag/resize wired into the store (still local-only).
4. **Main-process multi-view sync** — `applyLayout` replaces the single-active API for real; `LAYOUT_BOUNDS_UPDATE`/`LAYOUT_COMMIT` wired; persistence goes live; dock cut over to `openService`; old single-view files/channels deleted.
5. **Per-pane headers + navigation** — `PaneHeader`, `useNavStateStore`, nav IPC, magnify + `MagnifyBackdrop` implementing the resolved magnify-as-applyLayout-special-case design, drag-handle scoped to the header only.
6. **Settings interaction + polish** — disable/remove-strips-tile logic, optional `settingsScopedServiceId` Settings-dialog scrolling, Motion entrance polish on tiles, this documentation rewrite.

## Verification approach

Same as the original V1 build: `npm run typecheck`/`lint`/`build` after each milestone, plus launching the built app and checking main-process console output for IPC/lifecycle errors, plus (new for this pivot) a standalone scratch-script test of the tree math before any UI was built on top of it. The actual drag/dock/resize *feel* and visual correctness (no flicker, zones land where expected, magnify looks good) requires running `npm run dev` and trying it — not observable from the environment this was built in.
