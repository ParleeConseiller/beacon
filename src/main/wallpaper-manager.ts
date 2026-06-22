import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { app, dialog, net, protocol, type BrowserWindow } from 'electron';
import type { WallpaperConfig } from '@shared/types';
import './protocols';

const WALLPAPER_DIR_NAME = 'wallpaper';
const VIDEO_EXTENSIONS = new Set(['.mp4', '.webm']);

function getWallpaperDir(): string {
  return join(app.getPath('userData'), WALLPAPER_DIR_NAME);
}

/** Serves the copied wallpaper file via a custom protocol rather than a raw file:// URL — avoids
 *  loosening webSecurity/CSP just to load one local asset into an <img>/<video> src. */
export function registerWallpaperProtocol(): void {
  protocol.handle('beacon-wallpaper', (request) => {
    const filename = decodeURIComponent(new URL(request.url).pathname.replace(/^\/+/, ''));
    const filePath = join(getWallpaperDir(), filename);
    return net.fetch(pathToFileURL(filePath).toString());
  });
}

async function clearWallpaperFiles(): Promise<void> {
  const dir = getWallpaperDir();
  try {
    const entries = await readdir(dir);
    await Promise.all(entries.map((entry) => unlink(join(dir, entry))));
  } catch {
    // Directory doesn't exist yet — nothing to clear.
  }
}

/** Opens a native file picker, copies the chosen file into userData/wallpaper/ (never keeps a
 *  reference to the original path — robust against the source moving/being deleted), and clears
 *  any previous wallpaper file. Returns null if the user cancelled.
 *
 *  Passing `window` as the dialog's parent matters here: without it, the native dialog isn't
 *  modal-attached to any window, and on a frameless/custom-chrome BrowserWindow it can open
 *  behind the main window instead of in front of it — easy to miss entirely and look like
 *  nothing happened when the button was clicked. */
export async function pickWallpaper(window: BrowserWindow): Promise<WallpaperConfig | null> {
  const result = await dialog.showOpenDialog(window, {
    properties: ['openFile'],
    filters: [{ name: 'Images and videos', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif', 'mp4', 'webm'] }],
  });
  if (result.canceled || result.filePaths.length === 0) return null;

  const sourcePath = result.filePaths[0];
  const ext = extname(sourcePath).toLowerCase();
  const filename = `${randomUUID()}${ext}`;

  await mkdir(getWallpaperDir(), { recursive: true });
  await clearWallpaperFiles();
  await copyFile(sourcePath, join(getWallpaperDir(), filename));

  return { filename, kind: VIDEO_EXTENSIONS.has(ext) ? 'video' : 'image' };
}

export async function removeWallpaperFiles(): Promise<void> {
  await clearWallpaperFiles();
}
