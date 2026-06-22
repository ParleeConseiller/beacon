import { contextBridge, ipcRenderer } from 'electron';
import { IPC } from '@shared/ipc-channels';
import type {
  AppState,
  LayoutTreeState,
  NotificationBubble,
  NotificationSoundMode,
  ServiceConfig,
  TabWarmth,
  WallpaperFit,
} from '@shared/types';

const beaconAPI = {
  platform: process.platform,

  getSnapshot: (): Promise<AppState> => ipcRenderer.invoke(IPC.APP_STATE_GET_SNAPSHOT),

  onStateUpdate: (callback: (state: AppState) => void): (() => void) => {
    const listener = (_event: unknown, state: AppState) => callback(state);
    ipcRenderer.on(IPC.APP_STATE_BROADCAST, listener);
    return () => ipcRenderer.removeListener(IPC.APP_STATE_BROADCAST, listener);
  },

  onBadgeUpdate: (callback: (serviceId: string, count: number) => void): (() => void) => {
    const listener = (_event: unknown, payload: { serviceId: string; count: number }) =>
      callback(payload.serviceId, payload.count);
    ipcRenderer.on(IPC.BADGES_UPDATE, listener);
    return () => ipcRenderer.removeListener(IPC.BADGES_UPDATE, listener);
  },

  reportBadge: (serviceId: string, count: number): Promise<void> =>
    ipcRenderer.invoke(IPC.BADGE_REPORT, { serviceId, count }),

  updateService: (id: string, patch: Partial<ServiceConfig>): Promise<AppState> =>
    ipcRenderer.invoke(IPC.SERVICE_UPDATE, { id, patch }),

  addService: (service: Omit<ServiceConfig, 'id'>): Promise<AppState> =>
    ipcRenderer.invoke(IPC.SERVICE_ADD, service),

  removeService: (id: string): Promise<AppState> =>
    ipcRenderer.invoke(IPC.SERVICE_REMOVE, { id }),

  toggleDockCollapsed: (): void => {
    ipcRenderer.send(IPC.UI_TOGGLE_DOCK_COLLAPSED);
  },

  getAutostart: (): Promise<boolean> => ipcRenderer.invoke(IPC.SETTINGS_GET_AUTOSTART),

  setAutostart: (enabled: boolean): Promise<boolean> =>
    ipcRenderer.invoke(IPC.SETTINGS_SET_AUTOSTART, enabled),

  getAlwaysOnTop: (): Promise<boolean> => ipcRenderer.invoke(IPC.SETTINGS_GET_ALWAYS_ON_TOP),

  setAlwaysOnTop: (enabled: boolean): Promise<boolean> =>
    ipcRenderer.invoke(IPC.SETTINGS_SET_ALWAYS_ON_TOP, enabled),

  getAppVersion: (): Promise<string> => ipcRenderer.invoke(IPC.APP_GET_VERSION),

  getMinimizeToTray: (): Promise<boolean> => ipcRenderer.invoke(IPC.SETTINGS_GET_MINIMIZE_TO_TRAY),

  setMinimizeToTray: (enabled: boolean): Promise<boolean> =>
    ipcRenderer.invoke(IPC.SETTINGS_SET_MINIMIZE_TO_TRAY, enabled),

  getCloseToTray: (): Promise<boolean> => ipcRenderer.invoke(IPC.SETTINGS_GET_CLOSE_TO_TRAY),

  setCloseToTray: (enabled: boolean): Promise<boolean> =>
    ipcRenderer.invoke(IPC.SETTINGS_SET_CLOSE_TO_TRAY, enabled),

  commitLayout: (tabId: string, tree: LayoutTreeState): Promise<AppState> =>
    ipcRenderer.invoke(IPC.LAYOUT_COMMIT, { tabId, tree }),

  createTab: (name?: string): Promise<AppState> => ipcRenderer.invoke(IPC.TAB_CREATE, { name }),

  closeTab: (tabId: string): Promise<AppState> => ipcRenderer.invoke(IPC.TAB_CLOSE, { tabId }),

  switchTab: (tabId: string): Promise<AppState> => ipcRenderer.invoke(IPC.TAB_SWITCH, { tabId }),

  renameTab: (tabId: string, name: string): Promise<AppState> =>
    ipcRenderer.invoke(IPC.TAB_RENAME, { tabId, name }),

  setTabIcon: (tabId: string, icon: string | undefined): Promise<AppState> =>
    ipcRenderer.invoke(IPC.TAB_SET_ICON, { tabId, icon }),

  setTabWarmth: (mode: TabWarmth): Promise<AppState> => ipcRenderer.invoke(IPC.SETTINGS_SET_TAB_WARMTH, mode),

  pickWallpaper: (): Promise<AppState> => ipcRenderer.invoke(IPC.WALLPAPER_PICK),

  clearWallpaper: (): Promise<AppState> => ipcRenderer.invoke(IPC.WALLPAPER_CLEAR),

  setWallpaperOpacity: (opacity: number): Promise<AppState> =>
    ipcRenderer.invoke(IPC.SETTINGS_SET_WALLPAPER_OPACITY, opacity),

  setWallpaperFit: (fit: WallpaperFit): Promise<AppState> =>
    ipcRenderer.invoke(IPC.SETTINGS_SET_WALLPAPER_FIT, fit),

  setDockHoverMagnify: (enabled: boolean): Promise<AppState> =>
    ipcRenderer.invoke(IPC.SETTINGS_SET_DOCK_HOVER_MAGNIFY, enabled),

  setDockHoverMagnifyIntensity: (intensity: number): Promise<AppState> =>
    ipcRenderer.invoke(IPC.SETTINGS_SET_DOCK_HOVER_MAGNIFY_INTENSITY, intensity),

  setNotificationsBubbleEnabled: (enabled: boolean): Promise<AppState> =>
    ipcRenderer.invoke(IPC.SETTINGS_SET_NOTIFICATIONS_BUBBLE_ENABLED, enabled),

  setNotificationsSound: (mode: NotificationSoundMode): Promise<AppState> =>
    ipcRenderer.invoke(IPC.SETTINGS_SET_NOTIFICATIONS_SOUND, mode),

  pickCustomNotificationSound: (): Promise<AppState> =>
    ipcRenderer.invoke(IPC.NOTIFICATIONS_PICK_CUSTOM_SOUND),

  clearCustomNotificationSound: (): Promise<AppState> =>
    ipcRenderer.invoke(IPC.NOTIFICATIONS_CLEAR_CUSTOM_SOUND),

  bubbleClick: (serviceId: string): Promise<void> => ipcRenderer.invoke(IPC.BUBBLE_CLICK, { serviceId }),

  onBubblesUpdate: (callback: (bubbles: NotificationBubble[]) => void): (() => void) => {
    const listener = (_event: unknown, bubbles: NotificationBubble[]) => callback(bubbles);
    ipcRenderer.on(IPC.BUBBLES_UPDATE, listener);
    return () => ipcRenderer.removeListener(IPC.BUBBLES_UPDATE, listener);
  },
};

contextBridge.exposeInMainWorld('beaconAPI', beaconAPI);

export type BeaconAPI = typeof beaconAPI;
