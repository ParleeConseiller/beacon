export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS services (
  id                TEXT PRIMARY KEY,
  name              TEXT NOT NULL,
  url               TEXT NOT NULL,
  icon              TEXT NOT NULL,
  enabled           INTEGER NOT NULL DEFAULT 1,
  preload           INTEGER NOT NULL DEFAULT 1,
  sort_order        INTEGER NOT NULL,
  badge_title_regex TEXT,
  is_custom         INTEGER NOT NULL DEFAULT 0,
  zoom_factor       REAL,
  user_agent_mode   TEXT,
  custom_user_agent TEXT,
  icon_border_color     TEXT,
  icon_internal_color   TEXT,
  notifications_enabled INTEGER,
  media_enabled         INTEGER
);
`;
