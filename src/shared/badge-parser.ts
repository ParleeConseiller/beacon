export const DEFAULT_BADGE_TITLE_REGEX = '^\\(([0-9]+)\\)';

/** Extracts an unread count from a document title using a per-service regex (e.g. "(3) WhatsApp" -> 3). */
export function parseBadgeCount(title: string, pattern: string = DEFAULT_BADGE_TITLE_REGEX): number {
  const match = title.match(new RegExp(pattern));
  if (!match || !match[1]) return 0;
  const count = parseInt(match[1], 10);
  return Number.isFinite(count) ? count : 0;
}

const GMAIL_INBOX_HASH = /^(#(inbox(\/p\d+)?)?(\?.*)?)?$/;

/** Gmail only puts the inbox count in its title while the inbox list is open ("Inbox (3) - me@x - Gmail").
 *  Elsewhere the title is an email's subject or another label, which may hold unrelated numbers. */
function readGmailCount(title: string, hash: string): number | undefined {
  // The title is a bare "Gmail" while loading.
  if (!GMAIL_INBOX_HASH.test(hash) || !title.includes(' - ')) return undefined;
  const match = title.match(/^[^(]*\((\d[\d.,\s]*)\) - /);
  return match ? parseInt(match[1].replace(/\D/g, ''), 10) : 0;
}

/** The unread count a page currently shows, or undefined when it doesn't tell, in which case the last
 *  known count still stands. */
export function readUnreadCount(title: string, url: string, pattern?: string): number | undefined {
  if (!pattern && URL.canParse(url)) {
    const { hostname, hash } = new URL(url);
    if (hostname === 'mail.google.com') return readGmailCount(title, hash);
  }
  return parseBadgeCount(title, pattern);
}
