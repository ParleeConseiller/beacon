import { join } from 'node:path';
import { app, Menu, Tray, type BrowserWindow } from 'electron';

let quitting = false;
let tray: Tray | null = null;

/** True only once the tray's own "Quit" item has been clicked — the one path that should let the
 *  app actually exit instead of being intercepted by close-to-tray. */
export function isAppQuitting(): boolean {
  return quitting;
}

function getTrayIconPath(): string {
  return app.isPackaged
    ? join(process.resourcesPath, 'assets/app_icon_small.png')
    : join(__dirname, '../../assets/app_icon_small.png');
}

/** Creates the tray icon once. Safe to call multiple times (e.g. if a window is recreated after
 *  all windows close on macOS) — only the first call actually builds a Tray. */
export function createTray(window: BrowserWindow): void {
  if (tray) return;

  tray = new Tray(getTrayIconPath());
  tray.setToolTip('Beacon');
  tray.setContextMenu(
    Menu.buildFromTemplate([
      {
        label: 'Show Beacon',
        click: () => {
          window.show();
          window.focus();
        },
      },
      { type: 'separator' },
      {
        label: 'Quit',
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]),
  );

  tray.on('click', () => {
    if (window.isVisible()) {
      window.hide();
    } else {
      window.show();
      window.focus();
    }
  });
}
