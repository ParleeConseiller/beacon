import type { ServiceConfig } from './types';

const FALLBACK_CHROME_MAJOR = '156';

/** Well-known browser UA strings without the "Electron/x.x.x" token that makes some sites refuse to
 *  load (Teams serves a blank page). The Chrome version is taken from the engine actually running,
 *  so these stay current with every Electron upgrade; only the iOS one is a fixed string. */
function presets(chromeMajor: string) {
  return {
    desktop: `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeMajor}.0.0.0 Safari/537.36`,
    'mobile-android': `Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeMajor}.0.0.0 Mobile Safari/537.36`,
    'mobile-ios':
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
  };
}

/** Resolves a service's effective <webview> user-agent. Returns undefined for 'default' (and for
 *  an empty custom string), meaning "let Electron use its own UA". Pass the host page's own
 *  navigator.userAgent as `engineUserAgent`. */
export function resolveUserAgent(service: ServiceConfig, engineUserAgent: string): string | undefined {
  switch (service.userAgentMode) {
    case 'desktop':
    case 'mobile-android':
    case 'mobile-ios':
      return presets(engineUserAgent.match(/Chrome\/(\d+)/)?.[1] ?? FALLBACK_CHROME_MAJOR)[service.userAgentMode];
    case 'custom':
      return service.customUserAgent?.trim() || undefined;
    default:
      return undefined;
  }
}
