-- Cloudflare D1 Migration 0002 — Assinaturas rigorosas, 3 modos de vídeo, Materiais Adicionais e Recuperação
ALTER TABLE users ADD COLUMN subscription_starts_at TEXT;
ALTER TABLE users ADD COLUMN must_change_password INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN last_activity_at TEXT;
ALTER TABLE users ADD COLUMN accepted_terms_at TEXT;
ALTER TABLE users ADD COLUMN accepted_privacy_at TEXT;

ALTER TABLE subscription_plans ADD COLUMN access_conditions TEXT DEFAULT '';

ALTER TABLE payment_submissions ADD COLUMN member_name TEXT DEFAULT '';
ALTER TABLE payment_submissions ADD COLUMN member_email TEXT DEFAULT '';
ALTER TABLE payment_submissions ADD COLUMN member_phone TEXT DEFAULT '';
ALTER TABLE payment_submissions ADD COLUMN request_date TEXT DEFAULT '';
ALTER TABLE payment_submissions ADD COLUMN admin_notes TEXT DEFAULT '';
ALTER TABLE payment_submissions ADD COLUMN starts_at TEXT;
ALTER TABLE payment_submissions ADD COLUMN ends_at TEXT;

ALTER TABLE learning_phases ADD COLUMN cover_image TEXT DEFAULT '';

ALTER TABLE lessons ADD COLUMN video_source TEXT NOT NULL DEFAULT 'none';
ALTER TABLE lessons ADD COLUMN video_file_url TEXT DEFAULT '';
ALTER TABLE lessons ADD COLUMN video_mime TEXT DEFAULT '';
ALTER TABLE lessons ADD COLUMN video_size_bytes INTEGER DEFAULT 0;
ALTER TABLE lessons ADD COLUMN gdrive_embed_verified INTEGER DEFAULT 0;

CREATE TABLE IF NOT EXISTS password_resets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  token_hash TEXT NOT NULL,
  recovery_hint TEXT DEFAULT '',
  expires_at TEXT NOT NULL,
  used_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS additional_materials (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'PDFs',
  phase_id INTEGER,
  module_id INTEGER,
  lesson_id INTEGER,
  gdrive_url TEXT NOT NULL,
  cover_image TEXT DEFAULT '',
  is_published INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (phase_id) REFERENCES learning_phases(id) ON DELETE SET NULL,
  FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE SET NULL,
  FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_materials_scope ON additional_materials(phase_id, module_id, lesson_id);
