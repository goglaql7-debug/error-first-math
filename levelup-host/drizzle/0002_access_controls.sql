CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS tariff_lessons (
  tariff_id TEXT NOT NULL REFERENCES tariffs(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  PRIMARY KEY (tariff_id, lesson_id)
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS audit_events (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES users(id),
  target_user_id TEXT REFERENCES users(id),
  event_type TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS idx_sessions_user_expiry ON sessions(user_id, expires_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_tariff_lessons_lesson ON tariff_lessons(lesson_id);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_audit_events_created ON audit_events(created_at);