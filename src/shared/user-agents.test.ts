import { describe, expect, it } from 'vitest';
import { DEFAULT_SERVICES } from './default-services';
import type { ServiceConfig } from './types';
import { resolveUserAgent } from './user-agents';

const ENGINE = 'Mozilla/5.0 beacon/0.3.0 Chrome/201.0.1.2 Electron/60.0.0 Safari/537.36';
const service = (patch: Partial<ServiceConfig>): ServiceConfig => ({ ...DEFAULT_SERVICES[0], ...patch });

describe('resolveUserAgent', () => {
  it('leaves the default identity alone', () => {
    expect(resolveUserAgent(service({}), ENGINE)).toBeUndefined();
    expect(resolveUserAgent(service({ userAgentMode: 'custom', customUserAgent: '  ' }), ENGINE)).toBeUndefined();
  });

  it('follows the running Chrome version and never mentions Electron', () => {
    const ua = resolveUserAgent(service({ userAgentMode: 'desktop' }), ENGINE);
    expect(ua).toContain('Chrome/201.0.0.0');
    expect(ua).not.toContain('Electron');
  });

  it('gives Teams a Chrome identity by default', () => {
    const teams = DEFAULT_SERVICES.find((s) => s.id === 'teams')!;
    expect(resolveUserAgent(teams, ENGINE)).toContain('Chrome/201');
  });
});
