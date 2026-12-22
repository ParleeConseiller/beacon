import { shell, type BrowserWindow, type WebContents } from 'electron';
import { decideWindowOpen } from '@shared/link-policy';

const popups = new Set<BrowserWindow>();

function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return '';
  }
}

/** Routes a guest page's window.open()/target=_blank: outside links go to the system browser, while
 *  sign-in and call windows open as Beacon popups that share the service's session and opener. */
export function handleGuestWindows(contents: WebContents, getServiceUrl: () => string | undefined): void {
  contents.setWindowOpenHandler(({ url, disposition, features }) => {
    const serviceUrl = getServiceUrl();
    if (!serviceUrl) return { action: 'deny' };

    const decision = decideWindowOpen({ url, disposition, serviceUrl });
    if (decision === 'external') void shell.openExternal(new URL(url).href);
    if (decision !== 'popup') return { action: 'deny' };

    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        ...(/\bwidth=/.test(features) ? {} : { width: 900, height: 700 }),
        autoHideMenuBar: true,
        // The opener's frameless look must not carry over: the title bar is where this window
        // shows which site it's on.
        frame: true,
        titleBarStyle: 'default',
        webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true, webviewTag: false },
      },
    };
  });

  contents.on('did-create-window', (popup) => {
    popups.add(popup);
    popup.on('closed', () => popups.delete(popup));
    // Sign-in pages can reject the default Electron identity, so keep whatever the service uses.
    popup.webContents.setUserAgent(contents.getUserAgent());

    // A popup has no address bar, so its title always leads with the real host — otherwise a page
    // could pass itself off as any sign-in screen.
    const showHost = (): void => {
      if (popup.isDestroyed()) return;
      const host = hostOf(popup.webContents.getURL());
      const title = popup.webContents.getTitle();
      popup.setTitle(host ? `${host} — ${title}` : title);
    };
    popup.on('page-title-updated', (event) => {
      event.preventDefault();
      showHost();
    });
    popup.webContents.on('did-navigate', showHost);

    handleGuestWindows(popup.webContents, getServiceUrl);
  });
}

export function hasOpenPopups(): boolean {
  return popups.size > 0;
}

/** Same reason as destroyBubbleWindows(): a leftover popup would keep 'window-all-closed' from
 *  firing and leave Beacon running with no main window. */
export function closePopups(): void {
  for (const popup of [...popups]) popup.destroy();
}
