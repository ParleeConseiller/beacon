import { app } from 'electron';

export function getAutostart(): boolean {
  return app.getLoginItemSettings().openAtLogin;
}

export function setAutostart(enabled: boolean): void {
  app.setLoginItemSettings({ openAtLogin: enabled, path: process.execPath });
}
