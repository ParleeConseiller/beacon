# TODO

What's known to be missing or rough, as of the tiling-layout pivot. This is the actionable list;
`docs/ARCHITECTURE.md`'s "Known gaps / follow-ups" section has the technical detail behind each
item below, and `NOT_FOR_V1.md` covers things that are *deliberately* deferred (don't duplicate
that list here — check there first before adding something).

## From the original brief, not yet built

- [ ] **Command palette / quick-switcher.** The original brief explicitly called this out as an
      idea to extract from Wave Terminal's UI. Never built — currently just a line item in
      `NOT_FOR_V1.md`. Worth revisiting if the dock grows past a dozen services.
- [ ] **Self-host Inter.** Font stack references `'Inter', ... sans-serif` but no `.woff2` is
      bundled, so it falls back to the OS UI font. Small fix (`@fontsource/inter` or a manually
      bundled woff2 + `@font-face` in `index.css`).
- [ ] **Polished/licensed service icons.** Dock icons are original simple monoline glyphs, not
      real brand marks — fine functionally, not a finished visual design pass.

## Main defect

- [ ] **Services only run while they have an open tile.** Enabled services without one never load, so
      they give no badges or notifications; closing a tile stops the service; dragging or swapping
      tiles reloads the page (and would drop a call). Likely fix: keep every `<webview>` attached in
      one fixed layer and position it over its tile, instead of moving it with `react-reverse-portal`.
      Costs memory, since every enabled service would then really be running: measure it.

## Verification gaps

- [ ] **macOS and Linux are untested.** `electron-builder.yml` targets all three platforms and
      the code is platform-generic, but only Windows has actually been built and smoke-tested in
      this project so far — now including the custom title bar (`trafficLightPosition` specifically
      needs a real macOS run), the wallpaper feature, the app icon, the tray icon, and the
      chat-bubble notification windows. Needs an actual run on each before claiming cross-platform
      support. The icon specifically: `mac.icon` currently points at `assets/app_icon.png` (a
      `.png`, not a real `.icns`) — electron-builder may need a proper `.icns` conversion when
      actually building for macOS; this has only been confirmed to work for the Windows `.ico`. The
      tray icon is also a plain PNG, not a macOS "template image."
- [ ] **The notification chime's actual audibility/pleasantness was never confirmed.** The
      synthesized Web Audio "pop" (`src/renderer/lib/notification-sound.ts`) runs without error,
      but this environment can't listen to the result — worth a quick listen, and a custom-sound
      upload smoke test (the file-picker flow itself wasn't exercised, only the code path).
- [ ] **The notification bubble stack has no max-height/overflow handling.** It grows upward from
      a fixed bottom-right anchor as bubbles stack up; enough simultaneous notifications could push
      it off the top of the screen. Low likelihood in practice (would need many services notifying
      at once), but not handled.
- [ ] **Slack, Discord, Instagram, X, LinkedIn, Outlook and Teams were only checked signed out.** All
      reach their sign-in page (Outlook goes through a marketing page first). Badge counts and calls
      still need a real login to confirm.
- [ ] **Gmail's badge probably never counts.** Its title looks like "Inbox (3) - ...", but the default
      pattern only matches a count at the start. Fixing the pattern alone would pop a bubble every
      time you return to the inbox, because opening an email removes the count from the title.
- [ ] **Automated tests only cover `src/shared/`** (`npm test`). Main-process persistence, IPC and
      the renderer are still verified by hand.
- [ ] **No auto-update**, and the installer is unsigned.
- [ ] **Screen sharing in calls isn't supported** (no display-media handler); mic and camera are.
- [ ] **`npm audit` reports issues in electron-builder's own dependencies** (packaging tools, not
      shipped). No fixed electron-builder 26 exists yet; don't take `--force`, it downgrades to 25.
- [ ] **RAM/launch-speed were never measured or tuned.** The original brief listed "minimize RAM
      usage" and "launch quickly" as goals. Tabs can now multiply the always-warm service count
      (under "all tabs warm"); no profiling or optimization work has happened.

## Known rough edges (see `docs/ARCHITECTURE.md` for detail)

- [ ] Dragging a magnified tile still works as a tree operation even though the rest of the grid
      is hidden — minor UX confusion, not a crash risk.
- [ ] Fresh installs with no saved layout show an empty tile grid until the user opens something,
      unlike the original single-view V1 where a service was always active/visible by default.
      Both states are reasonable; worth a deliberate decision (e.g. auto-open the first enabled
      service on first-ever launch) rather than leaving it as an accidental side effect of the
      tiling pivot.
- [ ] Badges and nav state aren't tab-scoped at the store level (keyed by bare `serviceId`) — under
      "all tabs warm" with the same service open in two tabs, whichever tab's `<webview>` fires
      last wins the shared badge/URL display. Simple, reasonable default; not exact.
- [ ] Old pre-tab-migration session partitions (`persist:service-<id>`) are orphaned, not migrated
      to the new `persist:tab-<tabId>-service-<serviceId>` scheme — a one-time re-login cost for
      anyone who used Beacon before tabs existed.

## Explicitly not on this list

Forbidden features (AI assistants, unified inbox, Kanban, etc.) and deliberately-deferred ideas
(custom CSS injection, drag-to-reorder dock icons, multi-window/PIP) live in `NOT_FOR_V1.md`, not
here — that file is the place to add new "tempting but out of scope" ideas as they come up.
