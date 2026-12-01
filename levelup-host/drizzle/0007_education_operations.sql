CREATE TABLE education_entries (
 id TEXT PRIMARY KEY, kind TEXT NOT NULL, target TEXT NOT NULL, author TEXT NOT NULL REFERENCES users(id),
 value TEXT NOT NULL, note TEXT NOT NULL DEFAULT '', period TEXT NOT NULL DEFAULT (strftime('%Y-%m','now','+5 hours')),
 created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
--> statement-breakpoint
CREATE INDEX education_kind ON education_entries(kind,period,target);
--> statement-breakpoint
CREATE UNIQUE INDEX monthly_survey ON education_entries(author,kind,period) WHERE kind='survey';
--> statement-breakpoint
CREATE TABLE placement_questions (id TEXT PRIMARY KEY, prompt TEXT NOT NULL, answer TEXT NOT NULL);
--> statement-breakpoint
CREATE TABLE placement_results (id TEXT PRIMARY KEY, student TEXT NOT NULL REFERENCES users(id), correct INTEGER NOT NULL,total INTEGER NOT NULL,created_at TEXT DEFAULT CURRENT_TIMESTAMP);