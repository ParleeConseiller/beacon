# Beacon — Implementation Plan

> This is the implementation plan that was reviewed and approved before any code was written. Kept here verbatim for reference. See `README.md` for the as-built overview and `docs/ARCHITECTURE.md` for the as-built architecture (the two may have evolved slightly from this plan during implementation — those documents are the source of truth for "what is actually built"; this file is the source of truth for "what we originally intended and why").

## Context

The user wants a new greenfield Electron+React+TypeScript desktop app, "Beacon," built at `D:\DEV\beacon` (currently empty). Beacon is explicitly NOT a browser/messenger/productivity suite — it's a minimalist appliance: a left icon dock for switching between always-warm communication services (WhatsApp, Telegram, Gmail, Google Messages, Messenger, Google Calendar, ChatGPT), each rendered full-bleed in a center viewport, with notification badges and a settings panel. Local-first, no accounts/cloud/telemetry. `D:\DEV\waveterm` (Apache-2.0) is design/mechanics inspiration only — not to be forked or architecturally copied (it's terminal-centric).

Research already completed (via Explore + Plan subagents) confirmed: Wave uses `WebContentsView` (not deprecated `BrowserView`) with off-screen positioning for inactive views, CSS-variable-based Tailwind theming, Inter font, and a `db/` persistence layer — these mechanics are reusable concepts. The full architecture below adapts them for Beacon's simpler always-warm-with-isolated-sessions model, using the user's mandated stack (Electron, React, Vite via `electron-vite`, Tailwind, hand-scaffolded shadcn primitives, `motion`, Zustand, `better-sqlite3`, electron-builder).

User decision: build all 5 phases in one session, self-verified via build/lint/log inspection at each phase; final manual GUI verification is the user's to do since the agent building this cannot see the rendered window.

## Project structure (as planned)

```
D:\DEV\beacon\
├── package.json, tsconfig.json, tsconfig.node.json, electron.vite.config.ts
├── tailwind.config.ts, postcss.config.js, eslint.config.js, .prettierrc, .gitignore
├── electron-builder.yml, index.html, NOT_FOR_V1.md
├── resources/icons/ (icon.png/.ico/.icns, services/*.svg)
├── src/
│   ├── shared/        ipc-channels.ts, types.ts, default-services.ts
│   ├── main/          index.ts, main-window.ts, service-view-manager.ts, ipc-handlers.ts,
│   │                  app-state.ts, session-manager.ts, badge-parser.ts, autostart.ts,
│   │                  db/{database.ts, schema.sql, repository.ts}
│   ├── preload/       index.ts
│   └── renderer/      main.tsx, App.tsx, index.css, env.d.ts,
│                      components/{dock,viewport,settings,ui}/*, stores/*, hooks/*, lib/*
```

## Phase 1 — Shell app

One `BrowserWindow`, left dock (logo + one WhatsApp icon + settings button stub), one hardcoded `WebContentsView` for WhatsApp Web filling a viewport `<div>`.

- `src/shared/types.ts` / `ipc-channels.ts`: `ServiceConfig`, `AppState`, `ViewportBounds`; channels `viewport:bounds-update` (renderer→main `send`), `app-state:get-snapshot` (invoke), `app-state:broadcast` (main→renderer).
- `src/main/main-window.ts`: creates the window, loads dev server URL or built `index.html`.
- `src/main/service-view-manager.ts`: `ServiceViewManager` class — `createView`, `setActiveView`/`updateBounds` (single-view case for now).
- `src/main/app-state.ts`: in-memory singleton, hardcoded one-service state.
- `src/preload/index.ts`: `contextBridge.exposeInMainWorld('beaconAPI', {...})`.
- `src/renderer/components/viewport/ServiceViewport.tsx` + `hooks/useViewportBoundsReporter.ts`: `ResizeObserver` on the placeholder div reports bounds via `beaconAPI.reportViewportBounds` (fire-and-forget `send`, no debounce beyond the browser's natural RAF throttling).
- `src/renderer/components/dock/{Dock,DockIcon,DockSettingsButton}.tsx`, `stores/{useServicesStore,useUiStore}.ts`, `lib/cn.ts`, `components/ui/{button,tooltip}.tsx`.

**Verify:** `npm run dev` opens a window; WhatsApp Web QR screen renders full-bleed with no browser chrome; resizing the window resizes the content (proves bounds IPC works); no console/IPC errors.

## Phase 2 — Multi-service

All 7 built-in services, dock icon per enabled service, instant warm switching, isolated sessions.

- `src/shared/default-services.ts`: the 7 `ServiceConfig` entries (whatsapp, telegram, gmail, messages, messenger, calendar, chatgpt) with URLs from the prompt.
- `resources/icons/services/*.svg`: 7 simple monoline icons (avoid verbatim trademarked logo art; close-enough recognizable glyphs).
- `src/main/session-manager.ts`: `getServicePartition(id) => 'persist:service-' + id`; `configureSessionPermissions` granting only `notifications`, denying everything else.
- `src/main/service-view-manager.ts` (expanded): `Map<string, WebContentsView>`; `initializeAll()` creates+loads every enabled+preload service at startup with `backgroundThrottling: false` in `webPreferences`; `positionOffscreen` (`x:-10000,y:-10000`) for inactive views; `switchTo(id, bounds)` swaps active/offscreen synchronously using last-known bounds (no flicker).
- `ipc-channels.ts` + `ipc-handlers.ts` + `preload`: add `service:switch`.
- `Dock.tsx`/`DockIcon.tsx`: render all enabled services sorted by order, active-indicator styling.

**Verify:** 7 icons render; clicking swaps instantly with no reload flash; log into two services, quit/relaunch app, both stay logged in (partition persistence); confirm exactly 7 views created at startup (main-process log), not lazily.

## Phase 3 — Notification badges

- `src/main/badge-parser.ts`: regex-based title parsing (default `/^\(([0-9]+)\)/`, overridable per service via `badgeTitleRegex`).
- `service-view-manager.ts`: listens to `webContents.on('page-title-updated', ...)`, feeds parsed counts into `app-state.ts`.
- New lightweight `badges:update` broadcast channel (kept separate from full state broadcast since titles fire frequently).
- `session-manager.ts`: finalize notification permission grant (OS toast notifications work automatically once granted — no extra plumbing).
- `renderer/stores/useBadgeStore.ts`, `components/dock/DockBadge.tsx` (pill badge, "9+" cap, Motion pop-in via `lib/motion-presets.ts`).

**Verify:** message arrives on a non-active service → badge appears within seconds (proves background views aren't throttled); a real OS toast notification appears for at least one service; switching to a badged service clears it once the site's own title reverts.

## Phase 4 — Settings

In-memory mutations only this phase (SQLite wiring comes in Phase 5).

- `components/ui/{dialog,switch,input,scroll-area}.tsx` (hand-scaffolded Radix+Tailwind+cva primitives).
- `components/settings/{SettingsDialog,ServiceList,ServiceListItem,AddServiceForm,GeneralSettingsTab}.tsx`: enable/disable toggle, up/down reorder buttons (no drag-and-drop in V1), add/edit/remove custom services.
- New channels: `service:update`, `service:add`, `service:remove`, `ui:toggle-dock-collapsed`. Disabling a service destroys its `WebContentsView` (frees memory); re-enabling recreates it.
- `Dock.tsx`: collapse/expand toggle animated via `motion` (width transition); `ServiceViewport`'s existing `ResizeObserver` mechanism (Phase 1) automatically repositions the active view — no new IPC needed.

**Verify:** disable/re-enable/reorder/add/remove services all work live; dock collapse animates smoothly with the active view reflowing with no flicker/white-flash.

## Phase 5 — Persistence

- `src/main/db/{database.ts,schema.sql,repository.ts}`: `better-sqlite3` at `app.getPath('userData')/beacon.db`; tables `settings` (key/value JSON) and `services` (full `ServiceConfig` columns); first-run seed from `default-services.ts`.
- `app-state.ts`: hydrate from DB at startup; every mutator write-throughs to the repository before broadcasting.
- `main-window.ts`: persist/restore window bounds (debounced on move/resize, with off-screen sanity check against current displays) and active-service/dock-collapsed state on close.
- `src/main/autostart.ts`: `app.setLoginItemSettings` wrapper; wired to a toggle in `GeneralSettingsTab.tsx` via two new IPC channels.
- `electron-builder.yml`: finalized NSIS/AppImage+deb/dmg targets, icons, `postinstall: electron-builder install-app-deps` for the `better-sqlite3` native rebuild.

**Verify:** move window, change dock/active service, fully quit, relaunch — everything restored; inspect `beacon.db` directly to confirm rows; toggle autostart and confirm registration; run the Windows package build and confirm an installable NSIS exe is produced; delete the DB and relaunch to confirm clean reseed.

## Dependencies (high level, exact versions pinned at scaffold time)

- Runtime: `react`, `react-dom`, `zustand`, `motion`, `better-sqlite3`, `clsx`, `tailwind-merge`, `class-variance-authority`, `lucide-react`, `@radix-ui/react-{dialog,switch,tooltip,scroll-area}`.
- Dev: `electron`, `electron-vite`, `vite`, `@vitejs/plugin-react`, `typescript`, `tailwindcss` + `postcss` + `autoprefixer`, `electron-builder`, `@electron/rebuild`, `@types/*`, `eslint`/`typescript-eslint`, `prettier`, `vite-tsconfig-paths`.

## NOT_FOR_V1.md contents

AI assistants, unified inbox, email sync engines, RSS readers, notes, kanban boards, SSH terminals, Docker/HomeLab dashboards, plugin marketplace, cloud sync, user accounts, team collaboration — plus deferred-but-tempting: split-view of two services, custom CSS injection/theming per service, global quick-switcher palette, drag-to-reorder dock, multi-window/PIP mode.

## Verification approach

After each phase: run `npm run build` (or `tsc --noEmit`) and lint to catch errors that can be self-verified headlessly, plus `npm run dev` with main-process console/log inspection for IPC and view-lifecycle confirmation. Actual visual/UX confirmation (does it *feel* calm and premium, do animations look right, does login persist across real accounts) is the user's to do by running the app — this is flagged explicitly rather than claiming visual success that wasn't actually observed.
