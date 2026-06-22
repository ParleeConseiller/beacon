import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, readdir, unlink } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { app, dialog, net, protocol, type BrowserWindow } from 'electron';
import type { NotificationCustomSound } from '@shared/types';
import './protocols';

const SOUND_DIR_NAME = 'notification-sounds';

function getSoundDir(): string {
  return join(app.getPath('userData'), SOUND_DIR_NAME);
}

export function registerNotificationSoundProtocol(): void {
  protocol.handle('beacon-sound', (request) => {
    const filename = decodeURIComponent(new URL(request.url).pathname.replace(/^\/+/, ''));
    const filePath = join(getSoundDir(), filename);
    return net.fetch(pathToFileURL(filePath).toString());
  });
}

async function clearSoundFiles(): Promise<void> {
  const dir = getSoundDir();
  try {
    const entries = await readdir(dir);
    await Promise.all(entries.map((entry) => unlink(join(dir, entry))));
  } catch {
    // Directory doesn't exist yet — nothing to clear.
  }
}

/** Same copy-in/never-reference-the-original-path convention as pickWallpaper. */
export async function pickCustomSound(window: BrowserWindow): Promise<NotificationCustomSound | null> {
  const result = await dialog.showOpenDialog(window, {
    properties: ['openFile'],
    filters: [{ name: 'Audio', extensions: ['mp3', 'wav', 'ogg', 'm4a'] }],
  });
  if (result.canceled || result.filePaths.length === 0) return null;

  const sourcePath = result.filePaths[0];
  const ext = extname(sourcePath).toLowerCase();
  const filename = `${randomUUID()}${ext}`;

  await mkdir(getSoundDir(), { recursive: true });
  await clearSoundFiles();
  await copyFile(sourcePath, join(getSoundDir(), filename));

  return { filename };
}

export async function removeCustomSoundFiles(): Promise<void> {
  await clearSoundFiles();
}
