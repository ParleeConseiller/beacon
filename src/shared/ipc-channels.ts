/**
 * All IPC channel name constants, defined once and shared by main, preload, and renderer.
 * Never hand-type a channel string anywhere else.
 */
export const IPC = {
  // App state snapshot/broadcast.
  APP_STATE_GET_SNAPSHOT: 'app-state:get-snapshot',
  APP_STATE_BROADCAST: 'app-state:broadcast',

  // Notification badges (separate, high-frequency channel kept apart from full state broadcast).
  // Renderer-sourced now (each <webview>'s own page-title-updated DOM event), reported to main
  // so dock badges stay centrally broadcast to every component that needs them.
  BADGES_UPDATE: 'badges:update',
  BADGE_REPORT: 'badge:report',

  // Settings mutations and dock collapse toggle.
  SERVICE_UPDATE: 'service:update',
  SERVICE_ADD: 'service:add',
  SERVICE_REMOVE: 'service:remove',
  UI_TOGGLE_DOCK_COLLAPSED: 'ui:toggle-dock-collapsed',

  // Autostart settings.
  SETTINGS_GET_AUTOSTART: 'settings:get-autostart',
  SETTINGS_SET_AUTOSTART: 'settings:set-autostart',

  // Always-on-top window flag (direct OS/window setting, not part of the AppState broadcast).
  SETTINGS_GET_ALWAYS_ON_TOP: 'settings:get-always-on-top',
  SETTINGS_SET_ALWAYS_ON_TOP: 'settings:set-always-on-top',

  // Tray behavior (direct OS/window settings, not part of the AppState broadcast).
  SETTINGS_GET_MINIMIZE_TO_TRAY: 'settings:get-minimize-to-tray',
  SETTINGS_SET_MINIMIZE_TO_TRAY: 'settings:set-minimize-to-tray',
  SETTINGS_GET_CLOSE_TO_TRAY: 'settings:get-close-to-tray',
  SETTINGS_SET_CLOSE_TO_TRAY: 'settings:set-close-to-tray',

  // App metadata.
  APP_GET_VERSION: 'app:get-version',

  // Tiling layout — discrete committed actions (invoke, round-trips through AppState + SQLite).
  // No more live bounds-reporting channel: content is a normal DOM <webview> now, not a
  // separately-positioned native view.
  LAYOUT_COMMIT: 'layout:commit',

  // Tabs (isolated profiles).
  TAB_CREATE: 'tab:create',
  TAB_CLOSE: 'tab:close',
  TAB_SWITCH: 'tab:switch',
  TAB_RENAME: 'tab:rename',
  TAB_SET_ICON: 'tab:set-icon',
  SETTINGS_SET_TAB_WARMTH: 'settings:set-tab-warmth',

  // Wallpaper.
  WALLPAPER_PICK: 'wallpaper:pick',
  WALLPAPER_CLEAR: 'wallpaper:clear',
  SETTINGS_SET_WALLPAPER_OPACITY: 'settings:set-wallpaper-opacity',
  SETTINGS_SET_WALLPAPER_FIT: 'settings:set-wallpaper-fit',

  // Dock hover magnification (part of the AppState broadcast, like dockCollapsed).
  SETTINGS_SET_DOCK_HOVER_MAGNIFY: 'settings:set-dock-hover-magnify',
  SETTINGS_SET_DOCK_HOVER_MAGNIFY_INTENSITY: 'settings:set-dock-hover-magnify-intensity',

  // Chat-bubble notifications.
  SETTINGS_SET_NOTIFICATIONS_BUBBLE_ENABLED: 'settings:set-notifications-bubble-enabled',
  SETTINGS_SET_NOTIFICATIONS_SOUND: 'settings:set-notifications-sound',
  NOTIFICATIONS_PICK_CUSTOM_SOUND: 'notifications:pick-custom-sound',
  NOTIFICATIONS_CLEAR_CUSTOM_SOUND: 'notifications:clear-custom-sound',
  // Bubbles list (which services currently have an unseen notification) is ephemeral, never
  // persisted, and only the bubble-stack window cares about it — kept off the main AppState
  // broadcast on purpose, same reasoning as BADGES_UPDATE being its own channel.
  BUBBLES_UPDATE: 'bubbles:update',
  BUBBLE_CLICK: 'bubble:click',
} as const;
