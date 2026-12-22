import { app } from 'electron';

/** Must be the first local import in index.ts: a second copy has to stop before `database.ts` opens
 *  beacon.db and before both copies compete for the same session partitions. The first copy gets a
 *  'second-instance' event and shows its window instead. */
if (!app.requestSingleInstanceLock()) {
  app.exit(0);
}
