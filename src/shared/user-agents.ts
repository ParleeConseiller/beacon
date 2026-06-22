import type { ServiceConfig } from './types';

/** Static, well-known browser UA strings — none contain an "Electron/x.x.x" token, which is what
 *  makes Electron's default <webview> UA get flagged as "unsupported" by sites that allowlist
 *  known browser signatures (e.g. WhatsApp Web's outdated-browser warning) regardless of the
 *  actual underlying Chromium version. These will drift out of date over time; that's a cosmetic
 *  staleness issue, not a correctness bug — pick a newer one if a site starts rejecting these. */
export const USER_AGENT_PRESETS = {
  desktop:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'mobile-android':
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36',
  'mobile-ios':
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
} as const;

/** Resolves a service's effective <webview> user-agent. Returns undefined for 'default' (and for
 *  an empty custom string), meaning "let Electron use its own UA" — today's unchanged behavior. */
export function resolveUserAgent(service: ServiceConfig): string | undefined {
  switch (service.userAgentMode) {
    case 'desktop':
    case 'mobile-android':
    case 'mobile-ios':
      return USER_AGENT_PRESETS[service.userAgentMode];
    case 'custom':
      return service.customUserAgent?.trim() || undefined;
    default:
      return undefined;
  }
}
