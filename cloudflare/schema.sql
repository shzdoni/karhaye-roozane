-- اسکیمای دیتابیس Cloudflare D1 (SQLite) برای «کارهای روزانه»
-- اجرا: wrangler d1 execute karhaye-roozane-db --remote --file=schema.sql

CREATE TABLE IF NOT EXISTS auth_users (
  uid TEXT PRIMARY KEY,
  email TEXT UNIQUE,
  password_hash TEXT,
  password_salt TEXT,
  is_anonymous INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

-- جدول اصلی اسناد (جایگزین Firestore برای users, publicProfiles, friendships, invites, rooms, backups, sync, reports)
CREATE TABLE IF NOT EXISTS kv_docs (
  collection TEXT NOT NULL,
  doc_id TEXT NOT NULL,
  owner_uid TEXT,
  data_json TEXT NOT NULL,
  idx_host TEXT,
  idx_guest TEXT,
  idx_exp INTEGER,
  idx_ts INTEGER,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (collection, doc_id)
);

CREATE INDEX IF NOT EXISTS idx_kv_col_owner ON kv_docs (collection, owner_uid);
CREATE INDEX IF NOT EXISTS idx_kv_col_host ON kv_docs (collection, idx_host);
CREATE INDEX IF NOT EXISTS idx_kv_col_guest ON kv_docs (collection, idx_guest);
CREATE INDEX IF NOT EXISTS idx_kv_col_exp ON kv_docs (collection, idx_exp);
CREATE INDEX IF NOT EXISTS idx_kv_col_ts ON kv_docs (collection, idx_ts DESC);

-- پست‌های فید دوستان (جایگزین feed/{owner}/posts)
CREATE TABLE IF NOT EXISTS feed_posts (
  id TEXT PRIMARY KEY,
  owner_uid TEXT NOT NULL,
  data_json TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_feed_owner_time ON feed_posts (owner_uid, created_at DESC);

-- اتاق‌های چالش مشترک لایو (جایگزین Firebase Realtime Database)
CREATE TABLE IF NOT EXISTS live_rooms (
  code TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  owner_uid TEXT NOT NULL,
  members_json TEXT NOT NULL DEFAULT '{}',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

-- تراکنش‌های ضدتقلب امتیاز (جایگزین Cloud Function awardPoints — رایگان روی کلودفلر!)
CREATE TABLE IF NOT EXISTS point_transactions (
  tx_key TEXT PRIMARY KEY,
  uid TEXT NOT NULL,
  action TEXT NOT NULL,
  xp_awarded INTEGER NOT NULL,
  coins_awarded INTEGER NOT NULL,
  day_key TEXT NOT NULL,
  week_key TEXT NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ptx_uid_day ON point_transactions (uid, day_key);
