ALTER TABLE users ADD COLUMN telegram_chat_id TEXT;
--> statement-breakpoint
ALTER TABLE users ADD COLUMN phone TEXT;
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS payments (
  id TEXT PRIMARY KEY,
  enrollment_id TEXT NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  student_id TEXT NOT NULL REFERENCES users(id),
  amount_uzs INTEGER NOT NULL CHECK (amount_uzs >= 0),
  method TEXT NOT NULL DEFAULT 'cash' CHECK (method IN ('cash', 'card', 'payme', 'click', 'transfer')),
  period_added_days INTEGER NOT NULL DEFAULT 30 CHECK (period_added_days BETWEEN 1 AND 365),
  note TEXT NOT NULL DEFAULT '',
  recorded_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS idx_payments_student_created ON payments(student_id, created_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_users_telegram_chat ON users(telegram_chat_id);