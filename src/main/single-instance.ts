import { app } from 'electron';

/** Must come right after ./portable in index.ts, which picks the profile the lock belongs to: a second
 *  copy has to stop before `database.ts` opens beacon.db and before both copies compete for the same
 *  session partitions. The first copy gets a 'second-instance' event and shows its window instead. */
if (!app.requestSingleInstanceLock()) {
  app.exit(0);
}
