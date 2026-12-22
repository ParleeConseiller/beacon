import { useEffect } from 'react';
import { getRunningServices } from '@shared/running-services';
import { resolveUserAgent } from '@shared/user-agents';
import { useServicesStore } from '../../stores/useServicesStore';
import { useTabsStore } from '../../stores/useTabsStore';
import { useLayoutStore } from '../../stores/useLayoutStore';
import { useBadgeStore } from '../../stores/useBadgeStore';
import { useWallpaperStore } from '../../stores/useWallpaperStore';
import { warmPoolKey } from '../../stores/useWarmPoolStore';
import { ServiceWebview } from './ServiceWebview';

/** Renders every running service's page, on screen or not. Rendered by TileLayout as a sibling of the
 *  tiles: the pages must share the tiles' containing block to be anchored to them. */
export function WarmPool() {
  const services = useServicesStore((state) => state.services);
  const tabs = useTabsStore((state) => state.tabs);
  const activeTabId = useTabsStore((state) => state.activeTabId);
  const tabWarmth = useTabsStore((state) => state.tabWarmth);
  const liveTree = useLayoutStore((state) => state.liveTree);
  // A page under the cursor would swallow the pointer events a drag or resize depends on.
  const isGesturing = useLayoutStore((state) => state.isDragging || state.isResizing);
  const wallpaper = useWallpaperStore((state) => state.wallpaper);
  const contentOpacity = useWallpaperStore((state) => state.contentOpacity);

  const running = getRunningServices({ services, tabs, activeTabId, tabWarmth, liveTree });
  const runningIds = [...new Set(running.map((entry) => entry.service.id))].sort().join(',');

  // A stopped service can't report that its messages were read, so its last count would stay
  // on the dock forever.
  useEffect(() => {
    const ids = new Set(runningIds.split(','));
    for (const [serviceId, count] of Object.entries(useBadgeStore.getState().counts)) {
      if (count > 0 && !ids.has(serviceId)) void window.beaconAPI.reportBadge(serviceId, 0);
    }
  }, [runningIds]);

  return (
    <div className={isGesturing ? 'pointer-events-none' : undefined}>
      {running.map(({ tabId, service, visible }) => {
        const userAgent = resolveUserAgent(service, navigator.userAgent);
        return (
          <ServiceWebview
            // A live page can't be switched back to Electron's own identity, so a user-agent change
            // replaces the page.
            key={`${warmPoolKey(tabId, service.id)}:${userAgent ?? ''}`}
            tabId={tabId}
            service={service}
            visible={visible}
            userAgent={userAgent}
            opacity={wallpaper ? contentOpacity / 100 : 1}
          />
        );
      })}
    </div>
  );
}
