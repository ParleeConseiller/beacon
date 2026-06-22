import { join } from 'node:path';
import { app } from 'electron';
import Database from 'better-sqlite3';
import { SCHEMA_SQL } from './schema';

const dbPath = join(app.getPath('userData'), 'beacon.db');

export const db = new Database(dbPath);
db.pragma('journal_mode = WAL');
db.exec(SCHEMA_SQL);

/** Additive column migration for installs whose `services` table predates a given column —
 *  `CREATE TABLE IF NOT EXISTS` above only covers brand-new installs. */
function addColumnIfMissing(table: string, column: string, type: string): void {
  const columns = db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[];
  if (!columns.some((c) => c.name === column)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${type}`);
  }
}

addColumnIfMissing('services', 'zoom_factor', 'REAL');
addColumnIfMissing('services', 'user_agent_mode', 'TEXT');
addColumnIfMissing('services', 'custom_user_agent', 'TEXT');
addColumnIfMissing('services', 'icon_border_color', 'TEXT');
addColumnIfMissing('services', 'icon_internal_color', 'TEXT');
addColumnIfMissing('services', 'notifications_enabled', 'INTEGER');
