import { useEffect, useRef } from 'react';
import { InPortal } from 'react-reverse-portal';
import { getTabServicePartition } from '@shared/session-partition';
import { parseBadgeCount } from '@shared/badge-parser';
import { resolveUserAgent } from '@shared/user-agents';
import { useServicesStore } from '../../stores/useServicesStore';
import { useWarmPoolStore, warmPoolKey } from '../../stores/useWarmPoolStore';
import { useNavStateStore } from '../../stores/useNavStateStore';
import { useTabsStore } from '../../stores/useTabsStore';
import { useWallpaperStore } from '../../stores/useWallpaperStore';
import { useLoadErrorStore } from '../../stores/useLoadErrorStore';
import { ALLOW_POPUPS } from '../../lib/webview-attributes';

interface WarmEntry {
  tabId: string;
  serviceId: string;
  badgeTitleRegex?: string;
  zoomFactor: number;
  userAgent: string | undefined;
}

/**
 * Renders one <webview> per (tab, service) pair that should currently be warm, each wrapped in
 * an InPortal so it stays mounted regardless of which TileLeaf (if any) currently displays it via
 * OutPortal. This is the sole authority that creates/removes warm-pool entries.
 *
 * Warmth preserves the original "always warm regardless of whether it's currently tiled"
 * principle — gated by `enabled && preload`, not by tile presence — for whichever tab(s) the
 * `tabWarmth` setting says should be warm: "active-only" warms just the active tab's enabled
 * services; "all-warm" warms every tab's enabled services simultaneously (memory cost scales with
 * tab count).
 */
export function WarmPool() {
  const services = useServicesStore((state) => state.services);
  const tabs = useTabsStore((state) => state.tabs);
  const activeTabId = useTabsStore((state) => state.activeTabId);
  const tabWarmth = useTabsStore((state) => state.tabWarmth);
  const createPortal = useWarmPoolStore((state) => state.createPortal);
  const removePortal = useWarmPoolStore((state) => state.removePortal);
  const portals = useWarmPoolStore((state) => state.portals);
  const wallpaper = useWallpaperStore((state) => state.wallpaper);
  const contentOpacity = useWallpaperStore((state) => state.contentOpacity);
  const webviewOpacity = wallpaper ? contentOpacity / 100 : 1;
  // Re-render whenever the portal map changes shape.
  useWarmPoolStore((state) => state.version);

  const warmTabs = tabWarmth === 'all-warm' ? tabs : tabs.filter((tab) => tab.id === activeTabId);
  const warmServices = services.filter((service) => service.enabled && service.preload);
  const warmEntries: WarmEntry[] = warmTabs.flatMap((tab) =>
    warmServices.map((service) => ({
      tabId: tab.id,
      serviceId: service.id,
      badgeTitleRegex: service.badgeTitleRegex,
      zoomFactor: service.zoomFactor ?? 1,
      userAgent: resolveUserAgent(service, navigator.userAgent),
    })),
  );
  const warmKeysSorted = warmEntries
    .map((entry) => warmPoolKey(entry.tabId, entry.serviceId))
    .sort()
    .join(',');

  useEffect(() => {
    const warmKeys = new Set(warmKeysSorted ? warmKeysSorted.split(',') : []);
    for (const key of warmKeys) {
      createPortal(key);
    }
    for (const existingKey of Array.from(portals.keys())) {
      if (!warmKeys.has(existingKey)) removePortal(existingKey);
    }
  }, [warmKeysSorted, createPortal, removePortal, portals]);

  // Tracks what was last actually applied to each already-mounted <webview>, so changing a
  // service's zoom/user-agent setting reaches webviews that were warmed before the change. Zoom
  // applies instantly via setZoomFactor. A user-agent change instead tears down and recreates the
  // portal/<webview> (same mechanism already used for tab-warmth changes) so the guest re-attaches
  // with the new `useragent` JSX prop from a clean slate — there's no API to reliably reset a
  // live guest back to Electron's own default UA once overridden, only to set another string.
  const appliedRef = useRef(new Map<string, { zoomFactor: number; userAgent: string | undefined }>());
  useEffect(() => {
    for (const entry of warmEntries) {
      const key = warmPoolKey(entry.tabId, entry.serviceId);
      const applied = appliedRef.current.get(key);
      if (!applied) {
        appliedRef.current.set(key, { zoomFactor: entry.zoomFactor, userAgent: entry.userAgent });
        continue;
      }
      if (applied.userAgent !== entry.userAgent) {
        appliedRef.current.delete(key);
        removePortal(key);
        createPortal(key);
        continue;
      }
      if (applied.zoomFactor !== entry.zoomFactor) {
        useWarmPoolStore.getState().getWebviewRef(key)?.setZoomFactor(entry.zoomFactor);
        applied.zoomFactor = entry.zoomFactor;
      }
    }
  });

  return (
    <div className="absolute h-0 w-0 overflow-hidden" aria-hidden="true">
      {warmEntries.map(({ tabId, serviceId, badgeTitleRegex, zoomFactor, userAgent }) => {
        const key = warmPoolKey(tabId, serviceId);
        const node = portals.get(key);
        if (!node) return null;
        return (
          <InPortal key={key} node={node}>
            <webview
              ref={(el) => {
                useWarmPoolStore.getState().setWebviewRef(key, el);
                if (!el) return;

                const onTitleUpdate = (): void => {
                  const count = parseBadgeCount(el.getTitle(), badgeTitleRegex);
                  void window.beaconAPI.reportBadge(serviceId, count);
                };
                const onNav = (): void => {
                  useNavStateStore.getState().setNavState(serviceId, {
                    url: el.getURL(),
                    canGoBack: el.canGoBack(),
                    canGoForward: el.canGoForward(),
                  });
                };
                const onDomReady = (): void => el.setZoomFactor(zoomFactor);

                const onStartLoading = (): void => useLoadErrorStore.getState().clearError(key);
                const onFailLoad = (raw: Event): void => {
                  const event = raw as Electron.DidFailLoadEvent;
                  // -3 (ERR_ABORTED) is a navigation the page itself replaced or cancelled.
                  if (!event.isMainFrame || event.errorCode === -3) return;
                  useLoadErrorStore.getState().setError(key, { kind: 'failed', detail: event.errorDescription });
                };
                const onGone = (raw: Event): void => {
                  if ((raw as Electron.RenderProcessGoneEvent).details.reason === 'clean-exit') return;
                  useLoadErrorStore.getState().setError(key, { kind: 'crashed' });
                };

                el.addEventListener('did-start-loading', onStartLoading);
                el.addEventListener('did-fail-load', onFailLoad);
                el.addEventListener('render-process-gone', onGone);
                el.addEventListener('page-title-updated', onTitleUpdate);
                el.addEventListener('did-navigate', onNav);
                el.addEventListener('did-navigate-in-page', onNav);
                el.addEventListener('dom-ready', onDomReady);

                return () => {
                  el.removeEventListener('did-start-loading', onStartLoading);
                  el.removeEventListener('did-fail-load', onFailLoad);
                  el.removeEventListener('render-process-gone', onGone);
                  el.removeEventListener('page-title-updated', onTitleUpdate);
                  el.removeEventListener('did-navigate', onNav);
                  el.removeEventListener('did-navigate-in-page', onNav);
                  el.removeEventListener('dom-ready', onDomReady);
                };
              }}
              src={services.find((service) => service.id === serviceId)?.url}
              partition={getTabServicePartition(tabId, serviceId)}
              useragent={userAgent}
              {...ALLOW_POPUPS}
              style={{ width: '100%', height: '100%', opacity: webviewOpacity }}
            />
          </InPortal>
        );
      })}
    </div>
  );
}
