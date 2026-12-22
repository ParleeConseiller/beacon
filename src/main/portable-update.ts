import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { app } from 'electron';
import { portableRoot } from './portable';
import { APPLIED_MARKER, FAILED_MARKER, SWAP_ARGUMENT } from './portable-swap';

function removeLeftovers(root: string): void {
  process.noAsar = true;
  try {
    for (const name of ['app.old', 'update']) {
      rmSync(join(root, name), { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  } catch {
    // Still in use for a moment; the next start or update removes it.
  }
  process.noAsar = false;
}

// scripts/update-portable.ps1 leaves a new version in `update` when Beacon was open. A program can't
// replace its own files, so the new version does it once this one has exited, then opens itself.
// Imported after ./single-instance: only the copy that owns the data may do this.
if (portableRoot && app.hasSingleInstanceLock()) {
  const update = join(portableRoot, 'update');
  const newVersion = join(update, 'Beacon.exe');
  if (existsSync(join(update, APPLIED_MARKER))) {
    removeLeftovers(portableRoot);
  } else if (existsSync(newVersion) && !existsSync(join(update, FAILED_MARKER))) {
    spawn(newVersion, [SWAP_ARGUMENT], { cwd: portableRoot, detached: true, stdio: 'ignore' }).unref();
    app.exit(0);
  }
}
