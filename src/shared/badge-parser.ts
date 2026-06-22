export const DEFAULT_BADGE_TITLE_REGEX = '^\\(([0-9]+)\\)';

/** Extracts an unread count from a document title using a per-service regex (e.g. "(3) WhatsApp" -> 3). */
export function parseBadgeCount(title: string, pattern: string = DEFAULT_BADGE_TITLE_REGEX): number {
  const match = title.match(new RegExp(pattern));
  if (!match || !match[1]) return 0;
  const count = parseInt(match[1], 10);
  return Number.isFinite(count) ? count : 0;
}
