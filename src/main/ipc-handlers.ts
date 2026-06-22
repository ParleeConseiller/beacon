import { randomUUID } from 'node:crypto';
import { app, ipcMain, type BrowserWindow } from 'electron';
import { IPC } from '@shared/ipc-channels';
import type { LayoutTreeState, NotificationSoundMode, ServiceConfig, TabWarmth, WallpaperFit } from '@shared/types';
import { deleteNode, findLeafByServiceId } from '@shared/layout-tree';
import { appState } from './app-state';
import { getAutostart, setAutostart } from './autostart';
import { pickWallpaper, removeWallpaperFiles } from './wallpaper-manager';
import { pickCustomSound, removeCustomSoundFiles } from './notification-sound-manager';
import { handleBubbleClick } from './notification-bubbles';
import { getSetting, setSetting } from './db/repository';

const DEFAULT_WALLPAPER_CONTENT_OPACITY = 92;

/** Removes a service's tile (if any) from every tab's layout tree. Used whenever a service
 *  stops being available (disabled or removed) — its <webview> simply stops being rendered by
 *  the warm pool once the service is gone/disabled, nothing for main to tear down explicitly. */
function closeTileForService(serviceId: string): void {
  for (const tab of appState.getState().tabs) {
    const leafId = findLeafByServiceId(tab.layoutTree.rootNode, serviceId);
    if (!leafId) continue;
    const next: LayoutTreeState = structuredClone(tab.layoutTree);
    deleteNode(next, leafId);
    appState.setTabLayoutTree(tab.id, next);
  }
}

export function registerIpcHandlers(window: BrowserWindow): void {
  ipcMain.handle(IPC.APP_STATE_GET_SNAPSHOT, () => appState.getState());

  ipcMain.handle(IPC.LAYOUT_COMMIT, (_event, payload: { tabId: string; tree: LayoutTreeState }) => {
    appState.setTabLayoutTree(payload.tabId, payload.tree);
    return appState.getState();
  });

  ipcMain.handle(IPC.TAB_CREATE, (_event, payload?: { name?: string }) => {
    appState.addTab(payload?.name);
    return appState.getState();
  });

  ipcMain.handle(IPC.TAB_CLOSE, (_event, payload: { tabId: string }) => {
    appState.removeTab(payload.tabId);
    return appState.getState();
  });

  ipcMain.handle(IPC.TAB_SWITCH, (_event, payload: { tabId: string }) => {
    appState.switchActiveTab(payload.tabId);
    return appState.getState();
  });

  ipcMain.handle(IPC.TAB_RENAME, (_event, payload: { tabId: string; name: string }) => {
    appState.renameTab(payload.tabId, payload.name);
    return appState.getState();
  });

  ipcMain.handle(IPC.TAB_SET_ICON, (_event, payload: { tabId: string; icon: string | undefined }) => {
    appState.setTabIcon(payload.tabId, payload.icon);
    return appState.getState();
  });

  ipcMain.handle(IPC.SETTINGS_SET_TAB_WARMTH, (_event, mode: TabWarmth) => {
    appState.setTabWarmth(mode);
    return appState.getState();
  });

  ipcMain.handle(
    IPC.SERVICE_UPDATE,
    (_event, payload: { id: string; patch: Partial<ServiceConfig> }) => {
      const previous = appState.getState().services.find((service) => service.id === payload.id);
      const updated = appState.updateService(payload.id, payload.patch);

      if (previous && updated && previous.enabled && !updated.enabled) {
        closeTileForService(updated.id);
      }

      return appState.getState();
    },
  );

  ipcMain.handle(IPC.SERVICE_ADD, (_event, payload: Omit<ServiceConfig, 'id'>) => {
    const service: ServiceConfig = { ...payload, id: randomUUID(), isCustom: true };
    appState.addService(service);
    return appState.getState();
  });

  ipcMain.handle(IPC.SERVICE_REMOVE, (_event, payload: { id: string }) => {
    closeTileForService(payload.id);
    appState.removeService(payload.id);
    return appState.getState();
  });

  ipcMain.on(IPC.UI_TOGGLE_DOCK_COLLAPSED, () => {
    appState.toggleDockCollapsed();
  });

  ipcMain.handle(IPC.SETTINGS_GET_AUTOSTART, () => getAutostart());

  ipcMain.handle(IPC.SETTINGS_SET_AUTOSTART, (_event, enabled: boolean) => {
    setAutostart(enabled);
    return getAutostart();
  });

  ipcMain.handle(IPC.SETTINGS_GET_ALWAYS_ON_TOP, () => getSetting<boolean>('always_on_top') ?? false);

  ipcMain.handle(IPC.SETTINGS_SET_ALWAYS_ON_TOP, (_event, enabled: boolean) => {
    window.setAlwaysOnTop(enabled);
    setSetting('always_on_top', enabled);
    return enabled;
  });

  ipcMain.handle(IPC.APP_GET_VERSION, () => app.getVersion());

  ipcMain.handle(IPC.SETTINGS_GET_MINIMIZE_TO_TRAY, () => getSetting<boolean>('minimize_to_tray') ?? false);

  ipcMain.handle(IPC.SETTINGS_SET_MINIMIZE_TO_TRAY, (_event, enabled: boolean) => {
    setSetting('minimize_to_tray', enabled);
    return enabled;
  });

  ipcMain.handle(IPC.SETTINGS_GET_CLOSE_TO_TRAY, () => getSetting<boolean>('close_to_tray') ?? false);

  ipcMain.handle(IPC.SETTINGS_SET_CLOSE_TO_TRAY, (_event, enabled: boolean) => {
    setSetting('close_to_tray', enabled);
    return enabled;
  });

  ipcMain.handle(IPC.BADGE_REPORT, (_event, payload: { serviceId: string; count: number }) => {
    appState.setBadgeCount(payload.serviceId, payload.count);
  });

  ipcMain.handle(IPC.WALLPAPER_PICK, async () => {
    const wallpaper = await pickWallpaper(window);
    if (wallpaper) appState.setWallpaper(wallpaper, DEFAULT_WALLPAPER_CONTENT_OPACITY);
    return appState.getState();
  });

  ipcMain.handle(IPC.WALLPAPER_CLEAR, async () => {
    await removeWallpaperFiles();
    appState.clearWallpaper();
    return appState.getState();
  });

  ipcMain.handle(IPC.SETTINGS_SET_WALLPAPER_OPACITY, (_event, opacity: number) => {
    appState.setWallpaperContentOpacity(opacity);
    return appState.getState();
  });

  ipcMain.handle(IPC.SETTINGS_SET_WALLPAPER_FIT, (_event, fit: WallpaperFit) => {
    appState.setWallpaperFit(fit);
    return appState.getState();
  });

  ipcMain.handle(IPC.SETTINGS_SET_DOCK_HOVER_MAGNIFY, (_event, enabled: boolean) => {
    appState.setDockHoverMagnify(enabled);
    return appState.getState();
  });

  ipcMain.handle(IPC.SETTINGS_SET_DOCK_HOVER_MAGNIFY_INTENSITY, (_event, intensity: number) => {
    appState.setDockHoverMagnifyIntensity(intensity);
    return appState.getState();
  });

  ipcMain.handle(IPC.SETTINGS_SET_NOTIFICATIONS_BUBBLE_ENABLED, (_event, enabled: boolean) => {
    appState.setNotificationsBubbleEnabled(enabled);
    return appState.getState();
  });

  ipcMain.handle(IPC.SETTINGS_SET_NOTIFICATIONS_SOUND, (_event, mode: NotificationSoundMode) => {
    appState.setNotificationsSound(mode);
    return appState.getState();
  });

  ipcMain.handle(IPC.NOTIFICATIONS_PICK_CUSTOM_SOUND, async () => {
    const sound = await pickCustomSound(window);
    if (sound) appState.setNotificationsCustomSound(sound);
    return appState.getState();
  });

  ipcMain.handle(IPC.NOTIFICATIONS_CLEAR_CUSTOM_SOUND, async () => {
    await removeCustomSoundFiles();
    appState.setNotificationsCustomSound(null);
    return appState.getState();
  });

  ipcMain.handle(IPC.BUBBLE_CLICK, (_event, payload: { serviceId: string }) => {
    handleBubbleClick(payload.serviceId);
  });

  appState.subscribe((state) => {
    if (window.isDestroyed()) return;
    window.webContents.send(IPC.APP_STATE_BROADCAST, state);
  });

  appState.subscribeBadges((serviceId, count) => {
    if (window.isDestroyed()) return;
    window.webContents.send(IPC.BADGES_UPDATE, { serviceId, count });
  });
}
