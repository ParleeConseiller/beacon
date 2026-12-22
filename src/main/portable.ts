import { cpSync, existsSync, readdirSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { app, dialog } from 'electron';
import { sleep } from './portable-swap';

/** A portable copy is `<root>\app\Beacon.exe` with a `<root>\data` folder; everything it keeps goes in
 *  there. Null for installed and development copies. See scripts/update-portable.ps1. */
export const portableRoot = findPortableRoot();

function findPortableRoot(): string | null {
  if (!app.isPackaged) return null;
  const appDir = dirname(process.execPath);
  const root = dirname(appDir);
  return basename(appDir).toLowerCase() === 'app' && existsSync(join(root, 'data')) ? root : null;
}

/** Rebuilt by Chromium on demand, or only meaningful to the running copy. */
const NOT_IMPORTED = new Set([
  'Cache',
  'Code Cache',
  'DawnGraphiteCache',
  'DawnWebGPUCache',
  'GPUCache',
  'GPUPersistentCache',
  'GrShaderCache',
  'ShaderCache',
  'lockfile',
]);

function stop(message: string): never {
  dialog.showErrorBox('Beacon', message);
  process.exit(1);
}

function copyProfile(from: string, to: string): void {
  const isDb = (name: string): boolean => name.startsWith('beacon.db');
  const filter = (path: string): boolean => !NOT_IMPORTED.has(basename(path));
  const names = readdirSync(from).filter((name) => !NOT_IMPORTED.has(name));
  // beacon.db goes last: its presence is what marks the import as finished.
  const ordered = [
    ...names.filter((name) => !isDb(name)),
    ...names.filter((name) => isDb(name) && name !== 'beacon.db'),
    'beacon.db',
  ];
  for (const name of ordered) cpSync(join(from, name), join(to, name), { recursive: true, filter });
}

/** On its first start a portable copy takes over the ordinary copy's logins and settings. The original
 *  profile is only read. */
function importProfile(from: string, to: string): void {
  // The lock belongs to the ordinary profile here, so failing to get it means a copy is using it and
  // its login files are locked. One that was just quit needs a few seconds to finish.
  let isFree = app.requestSingleInstanceLock();
  for (let attempt = 0; !isFree && attempt < 8; attempt++) {
    sleep(1000);
    isFree = app.requestSingleInstanceLock();
  }
  if (!isFree) {
    stop(
      'Another copy of Beacon is open. Quit it first (from its tray icon if it hides there), then start ' +
        'this one again. It will bring over your logins and settings.',
    );
  }
  app.releaseSingleInstanceLock();
  // A closing copy gives up its lock before it has finished writing logins, but keeps those files locked
  // until it has, so a failed copy is simply repeated.
  for (let attempt = 1; ; attempt++) {
    try {
      copyProfile(from, to);
      return;
    } catch (error) {
      if (attempt >= 20) {
        stop(`Your logins and settings couldn't be copied, so nothing was started.\n\n${String(error)}`);
      }
      sleep(1000);
    }
  }
}

if (portableRoot) {
  const data = join(portableRoot, 'data');
  const ordinary = app.getPath('userData');
  if (!existsSync(join(data, 'beacon.db')) && existsSync(join(ordinary, 'beacon.db'))) {
    importProfile(ordinary, data);
  }
  app.setPath('userData', data);
  app.setPath('sessionData', data);
}
