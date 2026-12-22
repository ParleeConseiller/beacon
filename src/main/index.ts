import { app, BrowserWindow } from 'electron';
import './portable-swap';
import './portable';
import './single-instance';
import './portable-update';
import './user-agent';
import { createMainWindow } from './main-window';
import { registerIpcHandlers } from './ipc-handlers';
import { registerWallpaperProtocol } from './wallpaper-manager';
import { registerNotificationSoundProtocol } from './notification-sound-manager';
import { createTray } from './tray-manager';
import { createBubbleStackWindow, addOrBumpNotification } from './notification-bubbles';
import { appState } from './app-state';

app.whenReady().then(() => {
  registerWallpaperProtocol();
  registerNotificationSoundProtocol();
  const window = createMainWindow();
  registerIpcHandlers(window);
  createTray(window);
  createBubbleStackWindow();
  appState.subscribeNotifications(addOrBumpNotification);

  app.on('second-instance', () => {
    if (window.isDestroyed()) return;
    if (window.isMinimized()) window.restore();
    window.show();
    window.focus();
  });

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
