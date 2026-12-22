import { db } from './database';
import type { ServiceConfig } from '@shared/types';

interface ServiceRow {
  id: string;
  name: string;
  url: string;
  icon: string;
  enabled: number;
  preload: number;
  sort_order: number;
  badge_title_regex: string | null;
  is_custom: number;
  zoom_factor: number | null;
  user_agent_mode: ServiceConfig['userAgentMode'] | null;
  custom_user_agent: string | null;
  icon_border_color: string | null;
  icon_internal_color: string | null;
  notifications_enabled: number | null;
  media_enabled: number | null;
}

function rowToService(row: ServiceRow): ServiceConfig {
  return {
    id: row.id,
    name: row.name,
    url: row.url,
    icon: row.icon,
    enabled: Boolean(row.enabled),
    preload: Boolean(row.preload),
    order: row.sort_order,
    badgeTitleRegex: row.badge_title_regex ?? undefined,
    isCustom: Boolean(row.is_custom),
    zoomFactor: row.zoom_factor ?? undefined,
    userAgentMode: row.user_agent_mode ?? undefined,
    customUserAgent: row.custom_user_agent ?? undefined,
    iconBorderColor: row.icon_border_color ?? undefined,
    iconInternalColor: row.icon_internal_color ?? undefined,
    // NULL (unset) means "default = enabled", so it must map to undefined, not false.
    notificationsEnabled: row.notifications_enabled === null ? undefined : Boolean(row.notifications_enabled),
    mediaEnabled: Boolean(row.media_enabled),
  };
}

export function getAllServices(): ServiceConfig[] {
  const rows = db.prepare('SELECT * FROM services ORDER BY sort_order ASC').all() as ServiceRow[];
  return rows.map(rowToService);
}

export function seedServicesIfEmpty(defaults: ServiceConfig[]): void {
  const { count } = db.prepare('SELECT COUNT(*) as count FROM services').get() as {
    count: number;
  };
  if (count > 0) return;
  for (const service of defaults) {
    upsertService(service);
  }
}

/** Additive migration for existing installs: inserts any built-in default whose id isn't already
 *  present (e.g. a new service added to DEFAULT_SERVICES in a later release), without touching
 *  rows that already exist — never overwrites a user's edits to a service they already have. */
export function seedMissingDefaultServices(defaults: ServiceConfig[]): void {
  const existingIds = new Set(getAllServices().map((service) => service.id));
  for (const service of defaults) {
    if (!existingIds.has(service.id)) {
      upsertService(service);
    }
  }
}

const upsertStatement = db.prepare(`
  INSERT INTO services (
    id, name, url, icon, enabled, preload, sort_order, badge_title_regex, is_custom,
    zoom_factor, user_agent_mode, custom_user_agent, icon_border_color, icon_internal_color,
    notifications_enabled, media_enabled
  )
  VALUES (
    @id, @name, @url, @icon, @enabled, @preload, @sort_order, @badge_title_regex, @is_custom,
    @zoom_factor, @user_agent_mode, @custom_user_agent, @icon_border_color, @icon_internal_color,
    @notifications_enabled, @media_enabled
  )
  ON CONFLICT(id) DO UPDATE SET
    name = excluded.name,
    url = excluded.url,
    icon = excluded.icon,
    enabled = excluded.enabled,
    preload = excluded.preload,
    sort_order = excluded.sort_order,
    badge_title_regex = excluded.badge_title_regex,
    is_custom = excluded.is_custom,
    zoom_factor = excluded.zoom_factor,
    user_agent_mode = excluded.user_agent_mode,
    custom_user_agent = excluded.custom_user_agent,
    icon_border_color = excluded.icon_border_color,
    icon_internal_color = excluded.icon_internal_color,
    notifications_enabled = excluded.notifications_enabled,
    media_enabled = excluded.media_enabled
`);

export function upsertService(service: ServiceConfig): void {
  upsertStatement.run({
    id: service.id,
    name: service.name,
    url: service.url,
    icon: service.icon,
    enabled: service.enabled ? 1 : 0,
    preload: service.preload ? 1 : 0,
    sort_order: service.order,
    badge_title_regex: service.badgeTitleRegex ?? null,
    is_custom: service.isCustom ? 1 : 0,
    zoom_factor: service.zoomFactor ?? null,
    user_agent_mode: service.userAgentMode ?? null,
    custom_user_agent: service.customUserAgent ?? null,
    icon_border_color: service.iconBorderColor ?? null,
    icon_internal_color: service.iconInternalColor ?? null,
    notifications_enabled: service.notificationsEnabled === undefined ? null : service.notificationsEnabled ? 1 : 0,
    media_enabled: service.mediaEnabled ? 1 : 0,
  });
}

export function deleteService(id: string): void {
  db.prepare('DELETE FROM services WHERE id = ?').run(id);
}

export function getSetting<T>(key: string): T | null {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  if (!row) return null;
  try {
    return JSON.parse(row.value) as T;
  } catch {
    return null;
  }
}

const setSettingStatement = db.prepare(`
  INSERT INTO settings (key, value) VALUES (?, ?)
  ON CONFLICT(key) DO UPDATE SET value = excluded.value
`);

export function setSetting(key: string, value: unknown): void {
  setSettingStatement.run(key, JSON.stringify(value));
}

export interface WindowBoundsRecord {
  x: number;
  y: number;
  width: number;
  height: number;
  isMaximized: boolean;
}

export function getWindowBounds(): WindowBoundsRecord | null {
  return getSetting<WindowBoundsRecord>('window_bounds');
}

export function setWindowBounds(bounds: WindowBoundsRecord): void {
  setSetting('window_bounds', bounds);
}
