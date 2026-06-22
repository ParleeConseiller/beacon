import { useEffect } from 'react';
import type { AppState } from '@shared/types';
import { useServicesStore } from '../stores/useServicesStore';
import { useUiStore } from '../stores/useUiStore';
import { useBadgeStore } from '../stores/useBadgeStore';
import { useLayoutStore } from '../stores/useLayoutStore';
import { useTabsStore } from '../stores/useTabsStore';
import { useWallpaperStore } from '../stores/useWallpaperStore';
import { useNotificationsStore } from '../stores/useNotificationsStore';

/** Hydrates the renderer stores from the main process and keeps them in sync. */
export function useMainProcessSync(): void {
  const setSnapshot = useServicesStore((state) => state.setSnapshot);
  const setDockCollapsed = useUiStore((state) => state.setDockCollapsed);
  const setDockHoverMagnifySnapshot = useUiStore((state) => state.setDockHoverMagnifySnapshot);
  const setBadgeSnapshot = useBadgeStore((state) => state.setSnapshot);
  const setBadgeCount = useBadgeStore((state) => state.setCount);
  const setLayoutSnapshot = useLayoutStore((state) => state.setSnapshot);
  const setTabsSnapshot = useTabsStore((state) => state.setSnapshot);
  const setWallpaperSnapshot = useWallpaperStore((state) => state.setSnapshot);
  const setNotificationsSnapshot = useNotificationsStore((state) => state.setSnapshot);

  useEffect(() => {
    let cancelled = false;

    function applyState(state: AppState): void {
      setSnapshot(state.services);
      setDockCollapsed(state.dockCollapsed);
      setDockHoverMagnifySnapshot(state.dockHoverMagnify, state.dockHoverMagnifyIntensity);
      setTabsSnapshot(state.tabs, state.activeTabId, state.tabWarmth);
      setWallpaperSnapshot(state.wallpaper, state.wallpaperContentOpacity, state.wallpaperFit);
      setNotificationsSnapshot(state.notificationsBubbleEnabled, state.notificationsSound, state.notificationsCustomSound);
      const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
      if (activeTab) setLayoutSnapshot(activeTab.id, activeTab.layoutTree);
    }

    window.beaconAPI.getSnapshot().then((state) => {
      if (cancelled) return;
      applyState(state);
      setBadgeSnapshot(state.badges);
    });

    const unsubscribeState = window.beaconAPI.onStateUpdate(applyState);

    const unsubscribeBadges = window.beaconAPI.onBadgeUpdate((serviceId, count) => {
      setBadgeCount(serviceId, count);
    });

    return () => {
      cancelled = true;
      unsubscribeState();
      unsubscribeBadges();
    };
  }, [
    setSnapshot,
    setDockCollapsed,
    setDockHoverMagnifySnapshot,
    setBadgeSnapshot,
    setBadgeCount,
    setLayoutSnapshot,
    setTabsSnapshot,
    setWallpaperSnapshot,
    setNotificationsSnapshot,
  ]);
}
