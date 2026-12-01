CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  login TEXT NOT NULL COLLATE NOCASE UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('leader', 'teacher', 'student')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'blocked')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS courses (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS tariffs (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_uzs INTEGER NOT NULL DEFAULT 0 CHECK (price_uzs >= 0),
  duration_days INTEGER CHECK (duration_days IS NULL OR duration_days > 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS learning_plans (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id),
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS plan_sections (
  id TEXT PRIMARY KEY,
  plan_id TEXT NOT NULL REFERENCES learning_plans(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS lessons (
  id TEXT PRIMARY KEY,
  section_id TEXT NOT NULL REFERENCES plan_sections(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  video_key TEXT,
  video_bytes INTEGER CHECK (video_bytes IS NULL OR video_bytes >= 0),
  position INTEGER NOT NULL DEFAULT 0,
  required_score INTEGER NOT NULL DEFAULT 70 CHECK (required_score BETWEEN 0 AND 100),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS student_groups (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES courses(id),
  title TEXT NOT NULL,
  schedule_text TEXT NOT NULL DEFAULT '',
  starts_on TEXT,
  ends_on TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'archived')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS group_teachers (
  group_id TEXT NOT NULL REFERENCES student_groups(id) ON DELETE CASCADE,
  teacher_id TEXT NOT NULL REFERENCES users(id),
  assigned_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (group_id, teacher_id)
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS enrollments (
  id TEXT PRIMARY KEY,
  student_id TEXT NOT NULL REFERENCES users(id),
  course_id TEXT NOT NULL REFERENCES courses(id),
  tariff_id TEXT NOT NULL REFERENCES tariffs(id),
  group_id TEXT REFERENCES student_groups(id),
  period_number INTEGER NOT NULL DEFAULT 1 CHECK (period_number > 0),
  starts_on TEXT NOT NULL DEFAULT (date('now')),
  ends_on TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'paused', 'completed', 'withdrawn')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS lesson_progress (
  enrollment_id TEXT NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'locked' CHECK (status IN ('locked', 'available', 'in_progress', 'completed')),
  best_score INTEGER CHECK (best_score IS NULL OR best_score BETWEEN 0 AND 100),
  completed_at TEXT,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (enrollment_id, lesson_id)
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS quizzes (
  id TEXT PRIMARY KEY,
  lesson_id TEXT NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  required_score INTEGER NOT NULL DEFAULT 70 CHECK (required_score BETWEEN 0 AND 100),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived'))
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY,
  quiz_id TEXT NOT NULL REFERENCES quizzes(id) ON DELETE CASCADE,
  prompt TEXT NOT NULL,
  options_json TEXT NOT NULL,
  answer_key TEXT NOT NULL,
  explanation TEXT NOT NULL DEFAULT '',
  error_type TEXT,
  position INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id TEXT PRIMARY KEY,
  enrollment_id TEXT NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  quiz_id TEXT NOT NULL REFERENCES quizzes(id),
  score_percent INTEGER NOT NULL CHECK (score_percent BETWEEN 0 AND 100),
  passed INTEGER NOT NULL CHECK (passed IN (0, 1)),
  completed_at TEXT NOT NULL DEFAULT (datetime('now'))
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS group_sessions (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES student_groups(id) ON DELETE CASCADE,
  starts_at TEXT NOT NULL,
  topic TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'held', 'cancelled', 'rescheduled'))
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS attendance (
  session_id TEXT NOT NULL REFERENCES group_sessions(id) ON DELETE CASCADE,
  enrollment_id TEXT NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('present', 'late', 'absent', 'excused')),
  note TEXT NOT NULL DEFAULT '',
  marked_by TEXT REFERENCES users(id),
  marked_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (session_id, enrollment_id)
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS assignments (
  id TEXT PRIMARY KEY,
  group_id TEXT NOT NULL REFERENCES student_groups(id) ON DELETE CASCADE,
  lesson_id TEXT REFERENCES lessons(id),
  title TEXT NOT NULL,
  instructions TEXT NOT NULL DEFAULT '',
  due_at TEXT,
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
--> statement-breakpoint

CREATE TABLE IF NOT EXISTS assignment_submissions (
  assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
  enrollment_id TEXT NOT NULL REFERENCES enrollments(id) ON DELETE CASCADE,
  response_text TEXT NOT NULL DEFAULT '',
  score INTEGER CHECK (score IS NULL OR score BETWEEN 0 AND 100),
  teacher_feedback TEXT NOT NULL DEFAULT '',
  submitted_at TEXT,
  reviewed_at TEXT,
  reviewed_by TEXT REFERENCES users(id),
  PRIMARY KEY (assignment_id, enrollment_id)
);
--> statement-breakpoint

CREATE INDEX IF NOT EXISTS idx_users_role_status ON users(role, status);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_tariffs_course_status ON tariffs(course_id, status);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_lessons_section_position ON lessons(section_id, position);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_enrollments_student_status ON enrollments(student_id, status);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_enrollments_group_status ON enrollments(group_id, status);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_sessions_group_date ON group_sessions(group_id, starts_at);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS idx_attempts_enrollment_quiz ON quiz_attempts(enrollment_id, quiz_id);