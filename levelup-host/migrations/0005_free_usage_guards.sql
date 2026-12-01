CREATE TABLE IF NOT EXISTS monthly_media_usage (
  month_utc TEXT PRIMARY KEY,
  class_a_operations INTEGER NOT NULL DEFAULT 0,
  class_b_operations INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

