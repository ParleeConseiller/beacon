import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';

/** Passed to `<root>\update\Beacon.exe`, the waiting new version, to make it replace `<root>\app`. */
export const SWAP_ARGUMENT = '--replace-portable-app';
/** Left in `update` once it has been dealt with, so the next start doesn't try again. */
export const APPLIED_MARKER = 'applied';
export const FAILED_MARKER = 'failed';

const RETRY_MS = 500;
const RETRIES = 60;
const STALE_LOCK_MS = 120_000;

/** Blocks this process. Only for the moments before Beacon has any window. */
export function sleep(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** Renames `app` away, which only works once the old version has fully exited. */
function moveOldAway(app: string, old: string): void {
  for (let attempt = 1; ; attempt++) {
    try {
      rmSync(old, { recursive: true, force: true });
      if (existsSync(app)) renameSync(app, old);
      return;
    } catch (error) {
      if (attempt >= RETRIES) throw error;
      sleep(RETRY_MS);
    }
  }
}

function swap(root: string): void {
  const [app, next, old, update] = ['app', 'app.new', 'app.old', 'update'].map((name) => join(root, name));
  const lock = join(root, 'swap.lock');
  if (existsSync(lock) && Date.now() - statSync(lock).mtimeMs > STALE_LOCK_MS) rmSync(lock, { recursive: true });
  try {
    mkdirSync(lock);
  } catch {
    return; // Another start is already doing this, and will open the new version.
  }

  try {
    try {
      // Copied, not renamed: this very program runs from `update`. Copying to the side first keeps the
      // moment without a complete `app` as short as two renames.
      rmSync(next, { recursive: true, force: true });
      cpSync(update, next, { recursive: true });
      moveOldAway(app, old);
      renameSync(next, app);
      writeFileSync(join(update, APPLIED_MARKER), '');
    } catch (error) {
      if (!existsSync(app) && existsSync(old)) renameSync(old, app);
      writeFileSync(join(update, FAILED_MARKER), String(error));
      rmSync(next, { recursive: true, force: true });
    }
  } finally {
    rmSync(lock, { recursive: true, force: true });
  }
  spawn(join(app, 'Beacon.exe'), [], { cwd: root, detached: true, stdio: 'ignore' }).unref();
}

// Must be the first local import in index.ts: this run is only a file copier and must not open a profile.
if (process.argv.includes(SWAP_ARGUMENT)) {
  const folder = dirname(process.execPath);
  // Otherwise Electron treats app.asar as a folder instead of copying it as a file.
  process.noAsar = true;
  if (basename(folder).toLowerCase() === 'update') swap(dirname(folder));
  process.exit(0);
}
