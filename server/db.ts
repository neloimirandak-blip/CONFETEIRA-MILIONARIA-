import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const dataDir = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

export const uploadsDir = path.resolve(process.cwd(), 'uploads');
export const videosDir = path.join(uploadsDir, 'videos');
export const proofsDir = path.join(uploadsDir, 'proofs');
export const fontsDir = path.join(uploadsDir, 'fonts');

for (const dir of [uploadsDir, videosDir, proofsDir, fontsDir]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const dbPath = path.join(dataDir, 'confeiteira.db');
export const db = new DatabaseSync(dbPath);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

function hasColumn(table: string, col: string): boolean {
  const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
  return cols.some((c) => c.name === col);
}

function addColumnIfMissing(table: string, col: string, definition: string) {
  if (!hasColumn(table, col)) {
    db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${definition};`);
  }
}

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      description TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      phone TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'student',
      status TEXT NOT NULL DEFAULT 'active',
      subscription_status TEXT NOT NULL DEFAULT 'none',
      subscription_plan_id INTEGER,
      subscription_starts_at TEXT,
      subscription_expires_at TEXT,
      must_change_password INTEGER NOT NULL DEFAULT 0,
      last_activity_at TEXT,
      accepted_terms_at TEXT,
      accepted_privacy_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_profiles (
      user_id INTEGER PRIMARY KEY,
      business_name TEXT DEFAULT '',
      bio TEXT DEFAULT '',
      city TEXT DEFAULT '',
      instagram TEXT DEFAULT '',
      whatsapp TEXT DEFAULT '',
      avatar_url TEXT DEFAULT '',
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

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

    CREATE TABLE IF NOT EXISTS subscription_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      duration_days INTEGER NOT NULL DEFAULT 365,
      price_aoa REAL NOT NULL,
      features_json TEXT NOT NULL DEFAULT '[]',
      access_conditions TEXT DEFAULT '',
      is_active INTEGER NOT NULL DEFAULT 1,
      sort_order INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payment_submissions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      plan_id INTEGER NOT NULL,
      member_name TEXT DEFAULT '',
      member_email TEXT DEFAULT '',
      member_phone TEXT DEFAULT '',
      amount_aoa REAL NOT NULL,
      payment_method TEXT NOT NULL,
      reference_code TEXT NOT NULL,
      proof_url TEXT DEFAULT '',
      request_date TEXT DEFAULT '',
      notes TEXT DEFAULT '',
      admin_notes TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'payment_review',
      starts_at TEXT,
      ends_at TEXT,
      refund_reason TEXT DEFAULT '',
      refunded_at TEXT,
      reviewed_by INTEGER,
      reviewed_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (plan_id) REFERENCES subscription_plans(id)
    );

    CREATE TABLE IF NOT EXISTS learning_phases (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT UNIQUE NOT NULL,
      code TEXT NOT NULL,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      description TEXT NOT NULL,
      cover_image TEXT DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 1,
      is_published INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS modules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      phase_id INTEGER NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      cover_image TEXT NOT NULL DEFAULT '',
      carousel_group TEXT NOT NULL DEFAULT 'Aprende a produzir',
      sort_order INTEGER NOT NULL DEFAULT 1,
      is_published INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (phase_id) REFERENCES learning_phases(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS lessons (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      module_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      objectives_json TEXT NOT NULL DEFAULT '[]',
      explanation TEXT NOT NULL DEFAULT '',
      demonstration TEXT NOT NULL DEFAULT '',
      steps_json TEXT NOT NULL DEFAULT '[]',
      materials_json TEXT NOT NULL DEFAULT '[]',
      examples_json TEXT NOT NULL DEFAULT '[]',
      practical_exercise TEXT NOT NULL DEFAULT '',
      video_url TEXT NOT NULL DEFAULT '',
      video_source TEXT NOT NULL DEFAULT 'none',
      video_file_url TEXT DEFAULT '',
      video_mime TEXT DEFAULT '',
      video_size_bytes INTEGER DEFAULT 0,
      gdrive_embed_verified INTEGER DEFAULT 0,
      duration_minutes INTEGER NOT NULL DEFAULT 12,
      lesson_type TEXT NOT NULL DEFAULT 'production',
      is_free_preview INTEGER NOT NULL DEFAULT 0,
      sort_order INTEGER NOT NULL DEFAULT 1,
      is_published INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS lesson_resources (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      lesson_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      file_type TEXT NOT NULL DEFAULT 'PDF',
      file_url TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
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

    CREATE TABLE IF NOT EXISTS recipes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      module_id INTEGER,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      cover_image TEXT NOT NULL DEFAULT '',
      prep_time TEXT NOT NULL DEFAULT '45 min',
      yield_qty TEXT NOT NULL DEFAULT '12 unidades',
      ingredients_json TEXT NOT NULL DEFAULT '[]',
      steps_json TEXT NOT NULL DEFAULT '[]',
      tips TEXT NOT NULL DEFAULT '',
      conservation TEXT NOT NULL DEFAULT '',
      presentation TEXT NOT NULL DEFAULT '',
      commercial_suggestion TEXT NOT NULL DEFAULT '',
      suggested_price_aoa REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS favorites (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      item_type TEXT NOT NULL CHECK (item_type IN ('lesson', 'recipe')),
      item_id INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, item_type, item_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS lesson_progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      lesson_id INTEGER NOT NULL,
      completed INTEGER NOT NULL DEFAULT 1,
      completed_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE(user_id, lesson_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS certificates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      certificate_code TEXT UNIQUE NOT NULL,
      student_name TEXT NOT NULL,
      course_title TEXT NOT NULL,
      instructor_name TEXT NOT NULL,
      issued_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS profit_calculations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      ingredients_json TEXT NOT NULL DEFAULT '[]',
      packaging_cost REAL NOT NULL DEFAULT 0,
      other_costs REAL NOT NULL DEFAULT 0,
      quantity_produced INTEGER NOT NULL DEFAULT 1,
      selling_price REAL NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS business_orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      customer_name TEXT NOT NULL,
      customer_contact TEXT NOT NULL,
      product_name TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      delivery_date TEXT NOT NULL,
      total_amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'pendente',
      notes TEXT DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS business_sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_name TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      unit_price REAL NOT NULL DEFAULT 0,
      total_amount REAL NOT NULL DEFAULT 0,
      payment_channel TEXT NOT NULL DEFAULT 'WhatsApp',
      sale_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS business_expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      expense_date TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS business_catalog (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      price REAL NOT NULL DEFAULT 0,
      image_url TEXT DEFAULT '',
      is_available INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS marketing_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      platform TEXT NOT NULL,
      title TEXT NOT NULL,
      caption_template TEXT NOT NULL DEFAULT '',
      scheduled_date TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ideia',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS business_goals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      metric_type TEXT NOT NULL,
      target_value REAL NOT NULL DEFAULT 0,
      current_value REAL NOT NULL DEFAULT 0,
      deadline TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // Safe non-destructive migrations for existing databases
  addColumnIfMissing('users', 'subscription_starts_at', 'TEXT');
  addColumnIfMissing('users', 'must_change_password', 'INTEGER NOT NULL DEFAULT 0');
  addColumnIfMissing('users', 'last_activity_at', 'TEXT');
  addColumnIfMissing('users', 'accepted_terms_at', 'TEXT');
  addColumnIfMissing('users', 'accepted_privacy_at', 'TEXT');

  addColumnIfMissing('subscription_plans', 'access_conditions', "TEXT DEFAULT ''");

  addColumnIfMissing('payment_submissions', 'member_name', "TEXT DEFAULT ''");
  addColumnIfMissing('payment_submissions', 'member_email', "TEXT DEFAULT ''");
  addColumnIfMissing('payment_submissions', 'member_phone', "TEXT DEFAULT ''");
  addColumnIfMissing('payment_submissions', 'request_date', "TEXT DEFAULT ''");
  addColumnIfMissing('payment_submissions', 'admin_notes', "TEXT DEFAULT ''");
  addColumnIfMissing('payment_submissions', 'starts_at', 'TEXT');
  addColumnIfMissing('payment_submissions', 'ends_at', 'TEXT');

  addColumnIfMissing('learning_phases', 'cover_image', "TEXT DEFAULT ''");

  addColumnIfMissing('lessons', 'video_source', "TEXT NOT NULL DEFAULT 'none'");
  addColumnIfMissing('lessons', 'video_file_url', "TEXT DEFAULT ''");
  addColumnIfMissing('lessons', 'video_mime', "TEXT DEFAULT ''");
  addColumnIfMissing('lessons', 'video_size_bytes', 'INTEGER DEFAULT 0');
  addColumnIfMissing('lessons', 'gdrive_embed_verified', 'INTEGER DEFAULT 0');

  // If an older DB had strict CHECK constraint on users/payment_submissions status values, rebuild cleanly preserving rows
  const usersSqlRow = db
    .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'")
    .get() as { sql: string } | undefined;
  if (usersSqlRow?.sql && usersSqlRow.sql.includes("'pending', 'active', 'expired', 'refunded'")) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE users_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        phone TEXT DEFAULT '',
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'student',
        status TEXT NOT NULL DEFAULT 'active',
        subscription_status TEXT NOT NULL DEFAULT 'none',
        subscription_plan_id INTEGER,
        subscription_starts_at TEXT,
        subscription_expires_at TEXT,
        must_change_password INTEGER NOT NULL DEFAULT 0,
        last_activity_at TEXT,
        accepted_terms_at TEXT,
        accepted_privacy_at TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      );
      INSERT INTO users_new (id, name, email, phone, password_hash, role, status, subscription_status, subscription_plan_id, subscription_starts_at, subscription_expires_at, must_change_password, last_activity_at, accepted_terms_at, accepted_privacy_at, created_at)
      SELECT id, name, email, phone, password_hash, role, status,
             CASE WHEN subscription_status = 'pending' THEN 'payment_review' WHEN subscription_status = 'refunded' THEN 'rejected' ELSE subscription_status END,
             subscription_plan_id, subscription_starts_at, subscription_expires_at, must_change_password, last_activity_at, accepted_terms_at, accepted_privacy_at, created_at
      FROM users;
      DROP TABLE users;
      ALTER TABLE users_new RENAME TO users;
      PRAGMA foreign_keys = ON;
    `);
  }

  const paySqlRow = db
    .prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='payment_submissions'")
    .get() as { sql: string } | undefined;
  if (paySqlRow?.sql && paySqlRow.sql.includes("CHECK (status IN ('pending', 'approved', 'rejected', 'refunded'))")) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      CREATE TABLE payment_submissions_new (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        plan_id INTEGER NOT NULL,
        member_name TEXT DEFAULT '',
        member_email TEXT DEFAULT '',
        member_phone TEXT DEFAULT '',
        amount_aoa REAL NOT NULL,
        payment_method TEXT NOT NULL,
        reference_code TEXT NOT NULL,
        proof_url TEXT DEFAULT '',
        request_date TEXT DEFAULT '',
        notes TEXT DEFAULT '',
        admin_notes TEXT DEFAULT '',
        status TEXT NOT NULL DEFAULT 'payment_review',
        starts_at TEXT,
        ends_at TEXT,
        refund_reason TEXT DEFAULT '',
        refunded_at TEXT,
        reviewed_by INTEGER,
        reviewed_at TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        FOREIGN KEY (plan_id) REFERENCES subscription_plans(id)
      );
      INSERT INTO payment_submissions_new (id, user_id, plan_id, member_name, member_email, member_phone, amount_aoa, payment_method, reference_code, proof_url, request_date, notes, admin_notes, status, starts_at, ends_at, refund_reason, refunded_at, reviewed_by, reviewed_at, created_at)
      SELECT id, user_id, plan_id, member_name, member_email, member_phone, amount_aoa, payment_method, reference_code, proof_url, request_date, notes, admin_notes,
             CASE WHEN status = 'pending' THEN 'payment_review' ELSE status END,
             starts_at, ends_at, refund_reason, refunded_at, reviewed_by, reviewed_at, created_at
      FROM payment_submissions;
      DROP TABLE payment_submissions;
      ALTER TABLE payment_submissions_new RENAME TO payment_submissions;
      PRAGMA foreign_keys = ON;
    `);
  }

  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_modules_phase ON modules(phase_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_lessons_module ON lessons(module_id, sort_order);
    CREATE INDEX IF NOT EXISTS idx_progress_user ON lesson_progress(user_id, lesson_id);
    CREATE INDEX IF NOT EXISTS idx_payments_user ON payment_submissions(user_id, status);
    CREATE INDEX IF NOT EXISTS idx_materials_scope ON additional_materials(phase_id, module_id, lesson_id);
    CREATE INDEX IF NOT EXISTS idx_orders_user ON business_orders(user_id, delivery_date);
    CREATE INDEX IF NOT EXISTS idx_sales_user ON business_sales(user_id, sale_date);
    CREATE INDEX IF NOT EXISTS idx_expenses_user ON business_expenses(user_id, expense_date);
  `);
}
