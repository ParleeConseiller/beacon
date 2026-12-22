/** Hosts that belong to the same product even though their domains differ — a service moves between
 *  them during normal use (sign-in, calls), so they count as "still inside this service". */
const SAME_SERVICE_DOMAINS: string[][] = [
  ['microsoft.com', 'live.com', 'office.com', 'office365.com', 'microsoftonline.com', 'cloud.microsoft'],
  ['messenger.com', 'facebook.com'],
  ['openai.com', 'chatgpt.com'],
  ['x.com', 'twitter.com'],
  ['google.com'],
  ['slack.com'],
];

/** Third-party sign-in pages. They must open inside Beacon: in the system browser the login would
 *  complete in the wrong session and never reach the service. */
const SIGN_IN_HOSTS = [
  'accounts.google.com',
  'appleid.apple.com',
  'login.microsoftonline.com',
  'login.live.com',
];

function parseUrl(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

function isWithin(host: string, domain: string): boolean {
  return host === domain || host.endsWith(`.${domain}`);
}

/** True when `url` belongs to the same service as `serviceUrl`. Deliberately compares host suffixes
 *  rather than "the last two labels", which would treat every *.co.uk site as one service. */
export function isSameService(url: string, serviceUrl: string): boolean {
  const a = parseUrl(url);
  const b = parseUrl(serviceUrl);
  if (!a || !b) return false;
  if (a.protocol !== 'https:' && a.protocol !== b.protocol) return false;
  const hostA = a.hostname.replace(/^www\./, '');
  const hostB = b.hostname.replace(/^www\./, '');
  if (!hostA || !hostB) return false;
  if (isWithin(hostA, hostB) || isWithin(hostB, hostA)) return true;
  return SAME_SERVICE_DOMAINS.some(
    (group) => group.some((d) => isWithin(hostA, d)) && group.some((d) => isWithin(hostB, d)),
  );
}

export type WindowOpenDecision = 'popup' | 'external' | 'block';

/** Decides what a page's request for a new window becomes: a Beacon popup sharing the service's
 *  session, a page in the system browser, or nothing. */
export function decideWindowOpen(request: {
  url: string;
  disposition: string;
  serviceUrl: string;
}): WindowOpenDecision {
  // Sign-in and call flows commonly open a blank window first and navigate it afterwards.
  if (request.url === '' || request.url === 'about:blank') return 'popup';
  const url = parseUrl(request.url);
  if (!url) return 'block';
  if (url.protocol === 'blob:') return isSameService(url.origin, request.serviceUrl) ? 'popup' : 'block';
  if (url.protocol === 'mailto:' || url.protocol === 'tel:') return 'external';
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'block';
  // 'new-window' means the page asked for a sized popup, i.e. it expects to talk to it.
  if (request.disposition === 'new-window') return 'popup';
  if (SIGN_IN_HOSTS.includes(url.hostname)) return 'popup';
  return isSameService(request.url, request.serviceUrl) ? 'popup' : 'external';
}
