import { randomUUID } from 'node:crypto';
import type {
  AppState,
  LayoutTreeState,
  NotificationCustomSound,
  NotificationSoundMode,
  ServiceConfig,
  TabState,
  TabWarmth,
  WallpaperConfig,
  WallpaperFit,
} from '@shared/types';
import { DEFAULT_SERVICES } from '@shared/default-services';
import * as repo from './db/repository';

type Listener = (state: AppState) => void;
type BadgeListener = (serviceId: string, count: number) => void;
/** Fires only when a service's unread count *increases* — the trigger signal for a notification
 *  bubble. Distinct from BadgeListener (which fires on every count change, including resets to 0). */
type NotificationListener = (serviceId: string) => void;

interface TabsStateBlob {
  tabs: TabState[];
  activeTabId: string;
}

class AppStateStore {
  private state: AppState;
  private listeners = new Set<Listener>();
  private badgeListeners = new Set<BadgeListener>();
  private notificationListeners = new Set<NotificationListener>();

  constructor() {
    repo.seedServicesIfEmpty(DEFAULT_SERVICES);
    repo.seedMissingDefaultServices(DEFAULT_SERVICES);
    const services = repo.getAllServices();
    const dockCollapsed = repo.getSetting<boolean>('dock_collapsed') ?? false;
    const tabWarmth = repo.getSetting<TabWarmth>('tab_warmth') ?? 'active-only';
    const wallpaper = repo.getSetting<WallpaperConfig>('wallpaper') ?? null;
    const wallpaperContentOpacity = repo.getSetting<number>('wallpaper_content_opacity') ?? 100;
    const wallpaperFit = repo.getSetting<WallpaperFit>('wallpaper_fit') ?? 'cover';
    const dockHoverMagnify = repo.getSetting<boolean>('dock_hover_magnify') ?? true;
    const dockHoverMagnifyIntensity = repo.getSetting<number>('dock_hover_magnify_intensity') ?? 50;
    const notificationsBubbleEnabled = repo.getSetting<boolean>('notifications_bubble_enabled') ?? true;
    const notificationsSound = repo.getSetting<NotificationSoundMode>('notifications_sound') ?? 'default';
    const notificationsCustomSound = repo.getSetting<NotificationCustomSound>('notifications_custom_sound') ?? null;
    const notificationsBubblePosition =
      repo.getSetting<{ x: number; y: number }>('notifications_bubble_position') ?? null;

    let tabsBlob = repo.getSetting<TabsStateBlob>('tabs_state');
    if (!tabsBlob) {
      // Migration from the pre-tabs single layout: fold any existing layout_tree blob into one
      // seeded default tab rather than discarding it.
      const legacyLayoutTree = repo.getSetting<LayoutTreeState>('layout_tree');
      const defaultTab: TabState = {
        id: randomUUID(),
        name: 'Tab 1',
        layoutTree: legacyLayoutTree ?? { rootNode: null },
        createdAt: Date.now(),
      };
      tabsBlob = { tabs: [defaultTab], activeTabId: defaultTab.id };
      repo.setSetting('tabs_state', tabsBlob);
    }

    // Magnify is a transient view preference, never persisted — always clear on load.
    for (const tab of tabsBlob.tabs) {
      tab.layoutTree.magnifiedNodeId = undefined;
    }

    this.state = {
      services,
      dockCollapsed,
      badges: {},
      tabs: tabsBlob.tabs,
      activeTabId: tabsBlob.activeTabId,
      tabWarmth,
      wallpaper,
      wallpaperContentOpacity,
      wallpaperFit,
      dockHoverMagnify,
      dockHoverMagnifyIntensity,
      notificationsBubbleEnabled,
      notificationsSound,
      notificationsCustomSound,
      notificationsBubblePosition,
    };
  }

  getState(): AppState {
    return this.state;
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    for (const listener of this.listeners) listener(this.state);
  }

  private persistTabs(): void {
    repo.setSetting('tabs_state', { tabs: this.state.tabs, activeTabId: this.state.activeTabId });
  }

  setDockCollapsed(collapsed: boolean): void {
    this.state = { ...this.state, dockCollapsed: collapsed };
    repo.setSetting('dock_collapsed', collapsed);
    this.emit();
  }

  toggleDockCollapsed(): void {
    this.setDockCollapsed(!this.state.dockCollapsed);
  }

  setTabWarmth(mode: TabWarmth): void {
    this.state = { ...this.state, tabWarmth: mode };
    repo.setSetting('tab_warmth', mode);
    this.emit();
  }

  setWallpaper(wallpaper: WallpaperConfig, defaultOpacity: number): void {
    this.state = { ...this.state, wallpaper, wallpaperContentOpacity: defaultOpacity };
    repo.setSetting('wallpaper', wallpaper);
    repo.setSetting('wallpaper_content_opacity', defaultOpacity);
    this.emit();
  }

  clearWallpaper(): void {
    this.state = { ...this.state, wallpaper: null, wallpaperContentOpacity: 100 };
    repo.setSetting('wallpaper', null);
    repo.setSetting('wallpaper_content_opacity', 100);
    this.emit();
  }

  setWallpaperContentOpacity(opacity: number): void {
    const clamped = Math.max(0, Math.min(100, opacity));
    this.state = { ...this.state, wallpaperContentOpacity: clamped };
    repo.setSetting('wallpaper_content_opacity', clamped);
    this.emit();
  }

  setWallpaperFit(fit: WallpaperFit): void {
    this.state = { ...this.state, wallpaperFit: fit };
    repo.setSetting('wallpaper_fit', fit);
    this.emit();
  }

  setDockHoverMagnify(enabled: boolean): void {
    this.state = { ...this.state, dockHoverMagnify: enabled };
    repo.setSetting('dock_hover_magnify', enabled);
    this.emit();
  }

  setDockHoverMagnifyIntensity(intensity: number): void {
    const clamped = Math.max(0, Math.min(100, intensity));
    this.state = { ...this.state, dockHoverMagnifyIntensity: clamped };
    repo.setSetting('dock_hover_magnify_intensity', clamped);
    this.emit();
  }

  setNotificationsBubbleEnabled(enabled: boolean): void {
    this.state = { ...this.state, notificationsBubbleEnabled: enabled };
    repo.setSetting('notifications_bubble_enabled', enabled);
    this.emit();
  }

  setNotificationsSound(mode: NotificationSoundMode): void {
    this.state = { ...this.state, notificationsSound: mode };
    repo.setSetting('notifications_sound', mode);
    this.emit();
  }

  setNotificationsCustomSound(sound: NotificationCustomSound | null): void {
    this.state = { ...this.state, notificationsCustomSound: sound, notificationsSound: sound ? 'custom' : 'default' };
    repo.setSetting('notifications_custom_sound', sound);
    repo.setSetting('notifications_sound', this.state.notificationsSound);
    this.emit();
  }

  setNotificationsBubblePosition(position: { x: number; y: number }): void {
    this.state = { ...this.state, notificationsBubblePosition: position };
    repo.setSetting('notifications_bubble_position', position);
    this.emit();
  }

  setTabLayoutTree(tabId: string, tree: LayoutTreeState): void {
    const tabs = this.state.tabs.map((tab) => (tab.id === tabId ? { ...tab, layoutTree: tree } : tab));
    this.state = { ...this.state, tabs };
    this.persistTabs();
    this.emit();
  }

  addTab(name?: string): TabState {
    const tab: TabState = {
      id: randomUUID(),
      name: name ?? `Tab ${this.state.tabs.length + 1}`,
      layoutTree: { rootNode: null },
      createdAt: Date.now(),
    };
    this.state = { ...this.state, tabs: [...this.state.tabs, tab], activeTabId: tab.id };
    this.persistTabs();
    this.emit();
    return tab;
  }

  removeTab(tabId: string): void {
    if (this.state.tabs.length <= 1) return; // always keep at least one tab
    const tabs = this.state.tabs.filter((tab) => tab.id !== tabId);
    const activeTabId = this.state.activeTabId === tabId ? tabs[0].id : this.state.activeTabId;
    this.state = { ...this.state, tabs, activeTabId };
    this.persistTabs();
    this.emit();
  }

  switchActiveTab(tabId: string): void {
    if (!this.state.tabs.some((tab) => tab.id === tabId)) return;
    this.state = { ...this.state, activeTabId: tabId };
    this.persistTabs();
    this.emit();
  }

  renameTab(tabId: string, name: string): void {
    const tabs = this.state.tabs.map((tab) => (tab.id === tabId ? { ...tab, name } : tab));
    this.state = { ...this.state, tabs };
    this.persistTabs();
    this.emit();
  }

  setTabIcon(tabId: string, icon: string | undefined): void {
    const tabs = this.state.tabs.map((tab) => (tab.id === tabId ? { ...tab, icon } : tab));
    this.state = { ...this.state, tabs };
    this.persistTabs();
    this.emit();
  }

  updateService(id: string, patch: Partial<ServiceConfig>): ServiceConfig | undefined {
    let updated: ServiceConfig | undefined;
    const services = this.state.services.map((service) => {
      if (service.id !== id) return service;
      updated = { ...service, ...patch };
      return updated;
    });
    this.state = { ...this.state, services };
    if (updated) repo.upsertService(updated);
    this.emit();
    return updated;
  }

  addService(service: ServiceConfig): void {
    this.state = { ...this.state, services: [...this.state.services, service] };
    repo.upsertService(service);
    this.emit();
  }

  removeService(id: string): void {
    const services = this.state.services.filter((service) => service.id !== id);
    this.state = { ...this.state, services };
    repo.deleteService(id);
    this.emit();
  }

  subscribeBadges(listener: BadgeListener): () => void {
    this.badgeListeners.add(listener);
    return () => this.badgeListeners.delete(listener);
  }

  subscribeNotifications(listener: NotificationListener): () => void {
    this.notificationListeners.add(listener);
    return () => this.notificationListeners.delete(listener);
  }

  setBadgeCount(serviceId: string, count: number): void {
    const previousCount = this.state.badges[serviceId] ?? 0;
    this.state = { ...this.state, badges: { ...this.state.badges, [serviceId]: count } };
    for (const listener of this.badgeListeners) listener(serviceId, count);

    if (count <= previousCount) return;
    if (!this.state.notificationsBubbleEnabled) return;
    const service = this.state.services.find((candidate) => candidate.id === serviceId);
    if (!service || service.notificationsEnabled === false) return;
    for (const listener of this.notificationListeners) listener(serviceId);
  }
}

export const appState = new AppStateStore();
