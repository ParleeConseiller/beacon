import { useEffect, useState } from 'react';
import type { AppState } from '@shared/types';
import { getTabServicePartition } from '@shared/session-partition';
import { resolveUserAgent } from '@shared/user-agents';
import { ALLOW_POPUPS } from '../../lib/webview-attributes';

interface BubbleExpandProps {
  tabId: string;
  serviceId: string;
}

/** Renders in its own small always-on-top BrowserWindow, created fresh per bubble click (see
 *  notification-bubbles.ts's openExpandWindow) and closed on blur — that's the "click outside to
 *  dismiss" behavior, no extra click-tracking needed. Reuses the same session partition the
 *  service already uses in that tab, so this fresh <webview> opens already logged in. */
export function BubbleExpand({ tabId, serviceId }: BubbleExpandProps) {
  const [appState, setAppState] = useState<AppState | null>(null);

  useEffect(() => {
    window.beaconAPI.getSnapshot().then(setAppState);
  }, []);

  const service = appState?.services.find((candidate) => candidate.id === serviceId);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden rounded-xl border border-glass-border">
      <div
        className="flex h-9 flex-shrink-0 items-center px-3 text-sm font-medium text-foreground"
        style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
      >
        {service?.name ?? ''}
      </div>
      {service && (
        <webview
          src={service.url}
          partition={getTabServicePartition(tabId, serviceId)}
          useragent={resolveUserAgent(service, navigator.userAgent)}
          {...ALLOW_POPUPS}
          style={{ flex: 1, width: '100%' }}
        />
      )}
    </div>
  );
}
