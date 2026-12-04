CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  first_name VARCHAR(80) NOT NULL,
  last_name VARCHAR(80) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(25) NOT NULL,
  location VARCHAR(150) NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'student',
  is_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  blocked_reason TEXT NOT NULL DEFAULT '',
  blocked_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(20) NOT NULL DEFAULT 'student';
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_blocked BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS blocked_reason TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS blocked_at TIMESTAMPTZ NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_active_at TIMESTAMPTZ NULL;
ALTER TABLE users ADD COLUMN IF NOT EXISTS login_count INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS email_otps (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  purpose VARCHAR(30) NOT NULL,
  otp_hash TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_email_otps_lookup
  ON email_otps (email, purpose, created_at DESC);

CREATE TABLE IF NOT EXISTS user_progress (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  completed_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  revised_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  exam_date VARCHAR(20) NOT NULL DEFAULT '',
  alarm_setting JSONB NOT NULL DEFAULT '{"alarmTime":"","alarmLabel":"Study and Practice Test Alarm","alarmEnabled":false}'::jsonb,
  theme VARCHAR(10) NOT NULL DEFAULT 'light',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS test_records (
  id VARCHAR(120) PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  physics INTEGER NOT NULL,
  chemistry INTEGER NOT NULL,
  biology INTEGER NOT NULL,
  max_physics INTEGER NOT NULL,
  max_chemistry INTEGER NOT NULL,
  max_biology INTEGER NOT NULL,
  total INTEGER NOT NULL,
  max_total INTEGER NOT NULL,
  recorded_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_test_records_user
  ON test_records (user_id, recorded_at ASC);

CREATE TABLE IF NOT EXISTS study_targets (
  id VARCHAR(120) PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(220) NOT NULL,
  topic_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  resolved_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_topics_text TEXT NOT NULL DEFAULT '',
  target_date VARCHAR(20) NOT NULL,
  start_time VARCHAR(10) NOT NULL DEFAULT '',
  target_time VARCHAR(10) NOT NULL DEFAULT '21:00',
  email_reminder_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  status VARCHAR(20) NOT NULL DEFAULT 'active',
  morning_sent_on VARCHAR(20) NOT NULL DEFAULT '',
  pre_start_sent_on VARCHAR(20) NOT NULL DEFAULT '',
  completed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE study_targets ADD COLUMN IF NOT EXISTS start_time VARCHAR(10) NOT NULL DEFAULT '';
ALTER TABLE study_targets ADD COLUMN IF NOT EXISTS pre_start_sent_on VARCHAR(20) NOT NULL DEFAULT '';

CREATE INDEX IF NOT EXISTS idx_study_targets_user
  ON study_targets (user_id, target_date ASC);

CREATE TABLE IF NOT EXISTS feedback_messages (
  id SERIAL PRIMARY KEY,
  sender_name VARCHAR(120) NOT NULL,
  sender_email VARCHAR(255) NOT NULL,
  message TEXT NOT NULL,
  status VARCHAR(20) NOT NULL DEFAULT 'new',
  admin_note TEXT NOT NULL DEFAULT '',
  replied_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE feedback_messages ADD COLUMN IF NOT EXISTS status VARCHAR(20) NOT NULL DEFAULT 'new';
ALTER TABLE feedback_messages ADD COLUMN IF NOT EXISTS admin_note TEXT NOT NULL DEFAULT '';
ALTER TABLE feedback_messages ADD COLUMN IF NOT EXISTS replied_at TIMESTAMPTZ NULL;

CREATE TABLE IF NOT EXISTS online_tests (
  id VARCHAR(120) PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  subject VARCHAR(40) NOT NULL,
  chapter_name VARCHAR(200) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 30,
  marks_per_correct INTEGER NOT NULL DEFAULT 4,
  negative_marks INTEGER NOT NULL DEFAULT 1,
  questions JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_by_user_id INTEGER NULL REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_online_tests_published
  ON online_tests (is_published, created_at DESC);

CREATE TABLE IF NOT EXISTS online_test_attempts (
  id VARCHAR(120) PRIMARY KEY,
  test_id VARCHAR(120) NOT NULL REFERENCES online_tests(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  test_title VARCHAR(200) NOT NULL,
  subject VARCHAR(40) NOT NULL,
  chapter_name VARCHAR(200) NOT NULL,
  answers JSONB NOT NULL DEFAULT '{}'::jsonb,
  review_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  total_questions INTEGER NOT NULL,
  correct_count INTEGER NOT NULL,
  wrong_count INTEGER NOT NULL,
  unattempted_count INTEGER NOT NULL,
  score INTEGER NOT NULL,
  max_score INTEGER NOT NULL,
  marks_per_correct INTEGER NOT NULL DEFAULT 4,
  negative_marks INTEGER NOT NULL DEFAULT 1,
  time_taken_seconds INTEGER NOT NULL DEFAULT 0,
  camera_verified BOOLEAN NOT NULL DEFAULT FALSE,
  email_sent BOOLEAN NOT NULL DEFAULT FALSE,
  email_error TEXT NOT NULL DEFAULT '',
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_online_test_attempts_user
  ON online_test_attempts (user_id, submitted_at DESC);

CREATE INDEX IF NOT EXISTS idx_online_test_attempts_test
  ON online_test_attempts (test_id, submitted_at DESC);
