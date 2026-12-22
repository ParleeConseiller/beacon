export interface ServiceConfig {
  id: string;
  name: string;
  url: string;
  /** Icon identifier; resolved to resources/icons/services/<icon>.svg */
  icon: string;
  enabled: boolean;
  /** "Keep running in background": load at startup and keep running without a tile. When false, the
   *  service only runs while it has one. */
  preload: boolean;
  /** Sort order in the dock, ascending. */
  order: number;
  /** Regex (as a string, matched against document.title) used to extract an unread badge count. */
  badgeTitleRegex?: string;
  /** True for services the user added themselves, false for the 7 built-ins. */
  isCustom?: boolean;
  /** <webview> zoom factor, e.g. 0.9 = 90%. Undefined/1 = default size. */
  zoomFactor?: number;
  /** Which user-agent string this service's <webview> presents. 'default' = Electron's own
   *  (unchanged) UA, which includes an "Electron/x.x.x" token some sites don't recognize. */
  userAgentMode?: 'default' | 'desktop' | 'mobile-android' | 'mobile-ios' | 'custom';
  /** Raw user-agent string, used only when userAgentMode === 'custom'. */
  customUserAgent?: string;
  /** Dock/Settings icon's outline (stroke) color, as a CSS color string. Unset = currentColor. */
  iconBorderColor?: string;
  /** Dock/Settings icon's filled-shape (fill) color, as a CSS color string. Unset = currentColor. */
  iconInternalColor?: string;
  /** Whether this service can spawn a chat-bubble notification. Default true (unset = enabled) —
   *  this mirrors `enabled`'s "absence means on" shape used elsewhere on this type. */
  notificationsEnabled?: boolean;
  /** Whether this service may use the microphone and camera. Unset = off. */
  mediaEnabled?: boolean;
}

export type BadgeState = Record<string, number>;

/** Tab warmth: which tabs' open services stay preloaded simultaneously. See TabState. */
export type TabWarmth = 'active-only' | 'all-warm';

/** A tab is an isolated profile: its own tile layout and its own per-service session (so the
 *  same service can be logged into different accounts in different tabs). Which services exist
 *  at all (ServiceConfig[]) stays global, not per-tab. */
export interface TabState {
  id: string;
  name: string;
  /** Emoji glyph shown in the tab pill, e.g. "🏠". Undefined renders no icon. */
  icon?: string;
  layoutTree: LayoutTreeState;
  createdAt: number;
}

export interface WallpaperConfig {
  /** Filename only (under userData/wallpaper/) — never the original source path, so a moved or
   *  deleted source file can't break the wallpaper. */
  filename: string;
  kind: 'image' | 'video';
}

/** How the wallpaper image/video is sized within the window. 'tile' only applies to images —
 *  a video wallpaper silently falls back to 'cover' when this is 'tile'. */
export type WallpaperFit = 'cover' | 'contain' | 'stretch' | 'center' | 'tile';

export interface AppState {
  services: ServiceConfig[];
  dockCollapsed: boolean;
  badges: BadgeState;
  tabs: TabState[];
  activeTabId: string;
  tabWarmth: TabWarmth;
  wallpaper: WallpaperConfig | null;
  /** 0-100. Applied to chrome translucency and to each <webview>'s own opacity so the wallpaper
   *  shows through rendered content too. 100 (no change) when no wallpaper is set. */
  wallpaperContentOpacity: number;
  /** Default 'cover' — matches the wallpaper's pre-existing (and only) behavior. */
  wallpaperFit: WallpaperFit;
  /** macOS-dock-style hover magnification for the dock's service icons. Default true. */
  dockHoverMagnify: boolean;
  /** 0-100, default 50. Higher = icons grow more under the cursor. */
  dockHoverMagnifyIntensity: number;
  /** Master on/off for chat-bubble notifications. Default true. */
  notificationsBubbleEnabled: boolean;
  /** 'default' = synthesized Web Audio tone, no file. 'custom' uses notificationsCustomSound. */
  notificationsSound: NotificationSoundMode;
  notificationsCustomSound: NotificationCustomSound | null;
  /** Top-left corner of the bubble stack window, in screen coordinates. null = a default corner
   *  (bottom-right of the primary display), computed in main since only main knows display bounds. */
  notificationsBubblePosition: { x: number; y: number } | null;
}

export type NotificationSoundMode = 'default' | 'none' | 'custom';

export interface NotificationCustomSound {
  /** Filename only (under userData/notification-sounds/), same convention as WallpaperConfig. */
  filename: string;
}

/** One active chat bubble in the stack — a service with an unseen notification. */
export interface NotificationBubble {
  serviceId: string;
  /** Bumped (not replaced) so the stack UI can re-trigger its "pop" animation on repeat
   *  notifications for the same already-shown bubble. */
  bumpCount: number;
}

export interface AutostartSettings {
  enabled: boolean;
}

// --- Tiling layout ---

export type FlexDirection = 'row' | 'column';

/** Leaf payload: identifies which service a tile shows. `serviceId` is null for a freshly-split
 *  "empty" leaf awaiting a service pick (see EmptySplitPicker). */
export interface TileData {
  serviceId: string | null;
}

export interface LayoutNode {
  id: string;
  /** Present on leaf nodes only. */
  data?: TileData;
  /** Present on internal (split) nodes only. Mutually exclusive with `data`. */
  children?: LayoutNode[];
  flexDirection: FlexDirection;
  /** Relative flex weight among siblings (not a literal 0-100 percentage, just a weight normalized by the siblings' total). */
  size: number;
}

export interface LayoutTreeState {
  rootNode: LayoutNode | null;
  /** Persisted: survives restart. */
  focusedNodeId?: string;
  /** NOT persisted: reset to undefined on load. Magnify is a transient view preference. */
  magnifiedNodeId?: string;
}

export interface ServiceNavState {
  url: string;
  canGoBack: boolean;
  canGoForward: boolean;
}
