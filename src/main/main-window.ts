import { app, BrowserWindow, type BrowserWindowConstructorOptions, screen } from 'electron';
import { join } from 'node:path';
import { getSetting, getWindowBounds, setWindowBounds, type WindowBoundsRecord } from './db/repository';
import { configureSessionPermissions, findServiceForSession } from './session-manager';
import { closePopups, handleGuestWindows } from './guest-windows';
import { getTabServicePartition } from '@shared/session-partition';
import { TITLE_BAR_HEIGHT_PX } from '@shared/ui-constants';
import { appState } from './app-state';
import { isAppQuitting } from './tray-manager';
import { destroyBubbleWindows } from './notification-bubbles';

/** Security boundary for <webview>: a renderer can otherwise request any partition string it
 *  wants. Only allow attaching a guest whose partition matches a currently-known service's
 *  expected partition, and force the same hardening on every guest regardless of what was asked.
 *  Must be registered on every window that hosts a <webview> — `will-attach-webview` is a
 *  per-WebContents event, not a global one. */
export function registerWebviewSecurity(window: BrowserWindow): void {
  window.webContents.on('will-attach-webview', (event, webPreferences, params) => {
    const partition = params.partition;
    const { tabs, services } = appState.getState();
    const service = services.find((candidate) =>
      tabs.some((tab) => getTabServicePartition(tab.id, candidate.id) === partition),
    );

    if (!partition || !service) {
      event.preventDefault();
      return;
    }

    configureSessionPermissions(partition, service.id);
    webPreferences.nodeIntegration = false;
    webPreferences.contextIsolation = true;
    webPreferences.preload = undefined;
    webPreferences.backgroundThrottling = false;
  });

  window.webContents.on('did-attach-webview', (_event, guest) => {
    handleGuestWindows(guest, () => findServiceForSession(guest.session)?.url);
  });
}

/** The icon files live in the repo's top-level `assets/` folder, not under `src/`. In a packaged
 *  build they ship via electron-builder's `extraResources` (outside the asar) under
 *  `process.resourcesPath`; in dev they're just read straight from the project root. */
function getAppIconPath(): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'assets/app_icon.png')
    : join(__dirname, '../../assets/app_icon.png');
}

/** Frameless-with-custom-titlebar config, platform-specific since there's no portable way to
 *  combine a draggable custom region with native min/max/close otherwise. Windows/Linux get the
 *  OS-drawn overlay box (kept visually transparent so the renderer's own TitleBar shows through);
 *  macOS keeps its traffic lights repositioned to sit centered in the same strip height. */
function getTitleBarOptions(): Pick<BrowserWindowConstructorOptions, 'titleBarStyle' | 'titleBarOverlay' | 'trafficLightPosition'> {
  if (process.platform === 'darwin') {
    return {
      titleBarStyle: 'hidden',
      trafficLightPosition: { x: 12, y: (TITLE_BAR_HEIGHT_PX - 16) / 2 },
    };
  }
  return {
    titleBarStyle: 'hidden',
    titleBarOverlay: {
      color: '#00000000',
      symbolColor: '#e5e7eb',
      height: TITLE_BAR_HEIGHT_PX,
    },
  };
}

function sanitizeBounds(bounds: WindowBoundsRecord): WindowBoundsRecord | null {
  const fitsAnyDisplay = screen.getAllDisplays().some((display) => {
    const area = display.workArea;
    return (
      bounds.x >= area.x - 50 &&
      bounds.y >= area.y - 50 &&
      bounds.x < area.x + area.width &&
      bounds.y < area.y + area.height
    );
  });
  return fitsAnyDisplay ? bounds : null;
}

export function createMainWindow(): BrowserWindow {
  const saved = getWindowBounds();
  const sanitized = saved ? sanitizeBounds(saved) : null;

  const window = new BrowserWindow({
    width: sanitized?.width ?? 1280,
    height: sanitized?.height ?? 800,
    x: sanitized?.x,
    y: sanitized?.y,
    minWidth: 760,
    minHeight: 480,
    backgroundColor: '#0c0e13',
    autoHideMenuBar: true,
    show: false,
    icon: getAppIconPath(),
    ...getTitleBarOptions(),
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      sandbox: false,
      webviewTag: true,
    },
  });

  registerWebviewSecurity(window);

  if (sanitized?.isMaximized) {
    window.maximize();
  }

  window.setAlwaysOnTop(getSetting<boolean>('always_on_top') ?? false);

  window.once('ready-to-show', () => window.show());

  // 'minimize' isn't a cancelable Electron event (no preventDefault) — it already happened by the
  // time this fires, so the "to tray" behavior is just hiding it from the taskbar immediately after.
  window.on('minimize', () => {
    if (getSetting<boolean>('minimize_to_tray') ?? false) {
      window.hide();
    }
  });

  window.on('close', (event) => {
    if ((getSetting<boolean>('close_to_tray') ?? false) && !isAppQuitting()) {
      event.preventDefault();
      window.hide();
      return;
    }
    // The hidden notification-bubble stack window (always alive in the background) would
    // otherwise keep 'window-all-closed' from ever firing once this window actually closes,
    // silently leaving the app running invisibly instead of quitting like it always did before
    // bubbles existed.
    destroyBubbleWindows();
    closePopups();
  });

  let saveTimer: NodeJS.Timeout | null = null;
  const scheduleSave = (): void => {
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      setWindowBounds({ ...window.getBounds(), isMaximized: window.isMaximized() });
    }, 500);
  };

  window.on('resize', scheduleSave);
  window.on('move', scheduleSave);
  window.on('close', () => {
    if (saveTimer) clearTimeout(saveTimer);
    setWindowBounds({ ...window.getBounds(), isMaximized: window.isMaximized() });
  });

  if (process.env.ELECTRON_RENDERER_URL) {
    window.loadURL(process.env.ELECTRON_RENDERER_URL);
  } else {
    window.loadFile(join(__dirname, '../renderer/index.html'));
  }

  return window;
}
