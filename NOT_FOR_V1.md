# Not for V1

Beacon is a communication cockpit, not a Swiss-army knife. These ideas are explicitly out of scope for V1. Some are forbidden outright; others are reasonable future ideas that are deliberately deferred to protect V1's focus. Don't implement anything on this list without a conscious decision to revisit it.

> **Note on scope history:** the original brief explicitly ruled out "workspace manager" behavior
> (one active service at a time, no browser chrome). That decision was deliberately and explicitly
> reversed mid-build — V1 now ships a full Wave-Terminal-style drag-to-dock tiling layout with
> multiple services visible simultaneously, each with browser-style navigation chrome. See
> `docs/ARCHITECTURE.md`'s "Tiling layout" section for the reasoning and design. This file's other
> entries (AI assistants, unified inbox, etc.) are unaffected — that reversal was scoped narrowly to
> the layout/windowing model, not a general invitation to add browser/workspace features.

## Forbidden (would change what Beacon is)

- AI assistants / chat-with-your-inbox features
- Unified inbox / cross-service message aggregation
- Email sync engines (IMAP/SMTP clients)
- RSS readers
- Notes
- Kanban boards
- SSH terminals
- Docker dashboards
- HomeLab dashboards
- Plugin marketplace / third-party extensibility API
- Cloud sync
- User accounts
- Team collaboration features

## Deferred (tempting, but not essential for V1)

- **Custom CSS injection / theming per service** — letting users restyle or declutter individual web apps. Real value, but a real maintenance and security surface (arbitrary CSS/JS injection into third-party sites).
- **Global quick-switcher / command palette** (Cmd/Ctrl+K) — nice for power users, but the dock click is already instant in V1; revisit if the dock grows past a dozen services.
- **Drag-to-reorder dock icons** — Settings still ships up/down reorder buttons for the dock's own icon order. (Note this is different from *tile* drag-to-dock, which V1 does support — see `docs/ARCHITECTURE.md`.)
- **Popping a tile out into its own resizable window (general PIP)** — the tiling layout itself still lives inside the one main window; this remains deferred. (Narrower note: the chat-bubble notification feature *did* add two small, purpose-built always-on-top windows — see `docs/ARCHITECTURE.md`'s "Chat-bubble notifications" section — but that's a fixed-purpose notification UI, not a general "pop any tile into its own window" feature.)
- **Drag-disable while a tile is magnified** — dragging a magnified tile still technically works as a tree operation even though the rest of the grid is hidden; low-impact edge case, not worth a dedicated interactive-lock flag yet.
- **Per-tab badge/nav-state tracking** — badges and navigation state are keyed by bare `serviceId`, not `(tabId, serviceId)`. Under "all tabs warm" with the same service open in two tabs, whichever tab's `<webview>` last fired an event wins the shared display. Would need `useBadgeStore`/`useNavStateStore` (and `AppState.badges`) to become tab-scoped — a real schema change, not worth it unless someone actually hits this in practice.
- **Migrating pre-tab session partitions** — old `persist:service-<id>` partitions aren't copied into the new `persist:tab-<tabId>-service-<serviceId>` scheme; copying `Partitions/` directories main-side for a pre-1.0 app isn't worth the risk for a one-time re-login cost.

If a feature feels tempting while building something else, add it here instead of building it.
