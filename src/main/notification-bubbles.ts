import { join } from 'node:path';
import { BrowserWindow, screen } from 'electron';
import type { NotificationBubble } from '@shared/types';
import { IPC } from '@shared/ipc-channels';
import { appState } from './app-state';
import { registerWebviewSecurity } from './main-window';
import { hasOpenPopups } from './guest-windows';

const BUBBLE_SIZE_PX = 56;
const STACK_PADDING_PX = 16;
const STACK_WIDTH_PX = BUBBLE_SIZE_PX + STACK_PADDING_PX;
const SCREEN_MARGIN_PX = 24;
const EXPAND_WIDTH_PX = 380;
const EXPAND_HEIGHT_PX = 600;

let stackWindow: BrowserWindow | null = null;
let expandWindow: BrowserWindow | null = null;
const bubbles = new Map<string, NotificationBubble>();
let userMovedStack = false;

function indexHtmlPath(): string {
  return join(__dirname, '../renderer/index.html');
}

function stackHeight(): number {
  return STACK_PADDING_PX + bubbles.size * BUBBLE_SIZE_PX;
}

/** Default position anchors the stack's bottom-right corner to the primary display's corner, so
 *  it grows *upward* as bubbles stack up rather than drifting off-screen. Once the user drags it
 *  (see the 'moved' listener below), its literal position is preserved instead. */
function computeDefaultBounds(): { x: number; y: number } {
  const saved = appState.getState().notificationsBubblePosition;
  if (saved && userMovedStack) return saved;
  const workArea = screen.getPrimaryDisplay().workArea;
  return {
    x: workArea.x + workArea.width - STACK_WIDTH_PX - SCREEN_MARGIN_PX,
    y: workArea.y + workArea.height - stackHeight() - SCREEN_MARGIN_PX,
  };
}

function pushBubbleState(): void {
  if (!stackWindow || stackWindow.isDestroyed()) return;
  const list = Array.from(bubbles.values());
  stackWindow.webContents.send(IPC.BUBBLES_UPDATE, list);

  if (list.length === 0) {
    stackWindow.hide();
    return;
  }

  const { x, y } = computeDefaultBounds();
  stackWindow.setBounds({ x, y, width: STACK_WIDTH_PX, height: stackHeight() });
  stackWindow.show();
}

/** Creates the (initially hidden) always-on-top bubble-stack window. Call once at startup. */
export function createBubbleStackWindow(): BrowserWindow {
  const window = new BrowserWindow({
    width: STACK_WIDTH_PX,
    height: BUBBLE_SIZE_PX,
    frame: false,
    // No `backgroundColor` here — on Windows, explicitly setting one (even '#00000000')
    // alongside `transparent: true` reliably produces a visible grayish tint instead of true
    // per-pixel transparency. Omitting it entirely is what actually gets a clear window.
    transparent: true,
    hasShadow: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      sandbox: false,
    },
  });

  window.loadFile(indexHtmlPath(), { hash: 'bubble-stack' });

  let saveTimer: NodeJS.Timeout | null = null;
  window.on('moved', () => {
    userMovedStack = true;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      const { x, y } = window.getBounds();
      appState.setNotificationsBubblePosition({ x, y });
    }, 500);
  });

  stackWindow = window;
  return window;
}

/** Adds a new bubble, or bumps an existing one's `bumpCount` so the stack UI can replay its pop
 *  animation for repeat notifications on an already-shown service. */
export function addOrBumpNotification(serviceId: string): void {
  const existing = bubbles.get(serviceId);
  bubbles.set(serviceId, { serviceId, bumpCount: (existing?.bumpCount ?? 0) + 1 });
  pushBubbleState();
}

/** A bubble was clicked: it's been "seen" now, so remove it from the stack and open a small
 *  mini-browser of that service next to where the stack was. */
export function handleBubbleClick(serviceId: string): void {
  bubbles.delete(serviceId);
  pushBubbleState();
  openExpandWindow(serviceId);
}

function openExpandWindow(serviceId: string): void {
  expandWindow?.destroy();

  const { tabs, activeTabId, services } = appState.getState();
  const service = services.find((candidate) => candidate.id === serviceId);
  if (!service) return;
  const tabId = tabs.some((tab) => tab.id === activeTabId) ? activeTabId : tabs[0]?.id;
  if (!tabId) return;

  const stackBounds = stackWindow?.getBounds();
  const workArea = screen.getPrimaryDisplay().workArea;
  const preferLeft = !stackBounds || stackBounds.x > workArea.x + workArea.width / 2;
  const x = stackBounds
    ? preferLeft
      ? stackBounds.x - EXPAND_WIDTH_PX - 8
      : stackBounds.x + STACK_WIDTH_PX + 8
    : workArea.x + workArea.width - EXPAND_WIDTH_PX - SCREEN_MARGIN_PX;
  const y = stackBounds
    ? Math.max(workArea.y, Math.min(stackBounds.y, workArea.y + workArea.height - EXPAND_HEIGHT_PX))
    : workArea.y + SCREEN_MARGIN_PX;

  const window = new BrowserWindow({
    x,
    y,
    width: EXPAND_WIDTH_PX,
    height: EXPAND_HEIGHT_PX,
    frame: false,
    alwaysOnTop: true,
    skipTaskbar: true,
    show: false,
    backgroundColor: '#0c0e13',
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      sandbox: false,
      webviewTag: true,
    },
  });

  registerWebviewSecurity(window);
  window.loadFile(indexHtmlPath(), { hash: `bubble-expand:${tabId}:${serviceId}` });
  window.once('ready-to-show', () => {
    window.show();
    window.focus();
  });

  // The "click outside to dismiss" behavior, for free: losing focus closes it, same as a real
  // chat-head popup. Guarded by a short arm-delay after the window's *first* focus — attaching a
  // `<webview>` can cause a brief, spurious blur/focus blip right at creation that has nothing to
  // do with the user actually clicking away, which would otherwise close this before they ever
  // see it.
  let armed = false;
  window.once('focus', () => {
    setTimeout(() => {
      armed = true;
    }, 250);
  });
  window.on('blur', () => {
    // A sign-in popup takes focus too, and closing its opener here would break the login.
    if (armed && !hasOpenPopups()) window.close();
  });
  window.on('closed', () => {
    if (expandWindow === window) expandWindow = null;
  });

  expandWindow = window;
}

/** Called when the main window is genuinely closing (not hiding to tray) — without this, the
 *  still-alive hidden stack window would keep 'window-all-closed' from ever firing. */
export function destroyBubbleWindows(): void {
  stackWindow?.destroy();
  stackWindow = null;
  expandWindow?.destroy();
  expandWindow = null;
}
