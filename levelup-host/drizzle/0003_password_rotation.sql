ALTER TABLE users
ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0 CHECK (must_change_password IN (0, 1));
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS idx_users_login_status ON users(login, status);