ALTER TABLE users ADD COLUMN is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1));
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_users_archived_role ON users(is_archived, role);