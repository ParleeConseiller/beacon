import { useEffect, useRef } from 'react';
import type { ServiceConfig } from '@shared/types';
import { getTabServicePartition } from '@shared/session-partition';
import { readUnreadCount } from '@shared/badge-parser';
import { warmPoolKey, useWarmPoolStore } from '../../stores/useWarmPoolStore';
import { useNavStateStore } from '../../stores/useNavStateStore';
import { useLoadErrorStore } from '../../stores/useLoadErrorStore';
import { ALLOW_POPUPS } from '../../lib/webview-attributes';
import { tileAnchorName } from '../../lib/tile-anchor';
import { cn } from '../../lib/cn';

/** How long a page may hold up the background pages queued behind it. */
const SETTLE_TIMEOUT_MS = 5000;
/** Lets a page's title and address both catch up before they are read together. */
const BADGE_READ_DELAY_MS = 300;

interface ServiceWebviewProps {
  tabId: string;
  service: ServiceConfig;
  visible: boolean;
  userAgent: string | undefined;
  opacity: number;
}

/** One service page. It stays at the same place in the DOM for as long as it runs — detaching a
 *  <webview>, even to re-attach it straight away, restarts its page. Being shown in a tile only
 *  changes its CSS: it is pinned to that tile's body with anchor positioning. */
export function ServiceWebview({ tabId, service, visible, userAgent, opacity }: ServiceWebviewProps) {
  const ref = useRef<HTMLWebViewElement>(null);
  const isReady = useRef(false);
  const key = warmPoolKey(tabId, service.id);
  const zoomFactor = service.zoomFactor ?? 1;
  // Listeners are attached once per page; this lets them read settings changed since then.
  const latest = useRef({ zoomFactor, badgeTitleRegex: service.badgeTitleRegex });
  latest.current = { zoomFactor, badgeTitleRegex: service.badgeTitleRegex };

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const { clearError, setError } = useLoadErrorStore.getState();
    useWarmPoolStore.getState().setWebviewRef(key, el);

    const settle = (): void => useWarmPoolStore.getState().setSettled(key, true);
    const settleTimer = setTimeout(settle, SETTLE_TIMEOUT_MS);

    let badgeTimer: ReturnType<typeof setTimeout> | undefined;
    const scheduleBadgeRead = (): void => {
      clearTimeout(badgeTimer);
      badgeTimer = setTimeout(() => {
        const count = readUnreadCount(el.getTitle(), el.getURL(), latest.current.badgeTitleRegex);
        if (count !== undefined) void window.beaconAPI.reportBadge(service.id, count);
      }, BADGE_READ_DELAY_MS);
    };
    const onNav = (): void => {
      useNavStateStore.getState().setNavState(service.id, {
        url: el.getURL(),
        canGoBack: el.canGoBack(),
        canGoForward: el.canGoForward(),
      });
    };
    const onDomReady = (): void => {
      isReady.current = true;
      el.setZoomFactor(latest.current.zoomFactor);
    };
    const onStartLoading = (): void => clearError(key);
    const onFailLoad = (raw: Event): void => {
      const event = raw as Electron.DidFailLoadEvent;
      // -3 (ERR_ABORTED) is a navigation the page itself replaced or cancelled.
      if (!event.isMainFrame || event.errorCode === -3) return;
      setError(key, { kind: 'failed', detail: event.errorDescription });
    };
    const onGone = (raw: Event): void => {
      if ((raw as Electron.RenderProcessGoneEvent).details.reason === 'clean-exit') return;
      setError(key, { kind: 'crashed' });
    };

    const listeners: [string, (event: Event) => void][] = [
      ['page-title-updated', scheduleBadgeRead],
      ['did-navigate-in-page', scheduleBadgeRead],
      ['did-stop-loading', settle],
      ['did-navigate', onNav],
      ['did-navigate-in-page', onNav],
      ['dom-ready', onDomReady],
      ['did-start-loading', onStartLoading],
      ['did-fail-load', onFailLoad],
      ['render-process-gone', onGone],
    ];
    for (const [name, listener] of listeners) el.addEventListener(name, listener);
    return () => {
      for (const [name, listener] of listeners) el.removeEventListener(name, listener);
      clearTimeout(settleTimer);
      clearTimeout(badgeTimer);
      useWarmPoolStore.getState().setSettled(key, false);
      useWarmPoolStore.getState().setWebviewRef(key, null);
      clearError(key);
    };
  }, [key, service.id]);

  useEffect(() => {
    // Before the first dom-ready the call throws; onDomReady applies the value then.
    if (isReady.current) ref.current?.setZoomFactor(zoomFactor);
  }, [zoomFactor]);

  return (
    <div
      // `invisible`, never `hidden`: display:none stops the page. Unanchored pages keep the full
      // area as their size so they don't lay themselves out for a zero-width window.
      className={cn('absolute overflow-hidden rounded-b-lg', visible ? 'bg-glass' : 'invisible inset-0')}
      style={
        visible
          ? {
              positionAnchor: tileAnchorName(service.id),
              positionVisibility: 'always',
              top: 'anchor(top)',
              left: 'anchor(left)',
              width: 'anchor-size(width)',
              height: 'anchor-size(height)',
            }
          : undefined
      }
    >
      <webview
        ref={ref}
        src={service.url}
        partition={getTabServicePartition(tabId, service.id)}
        useragent={userAgent}
        {...ALLOW_POPUPS}
        style={{ display: 'flex', width: '100%', height: '100%', opacity }}
      />
    </div>
  );
}
