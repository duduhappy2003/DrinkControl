// SQLite 客户端 — 单例
// 启动时若表不存在，直接建表（第一版不用外部迁移工具）

import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import path from 'node:path'
import fs from 'node:fs'
import * as schema from './schema.js'

const dbPath = process.env.DB_PATH ?? './data/app.db'
const abs = path.resolve(dbPath)
fs.mkdirSync(path.dirname(abs), { recursive: true })

const sqlite = new Database(abs)
sqlite.pragma('journal_mode = WAL')
sqlite.pragma('foreign_keys = ON')

export const db = drizzle(sqlite, { schema })
export { schema }

// 内嵌建表 SQL（等价于 drizzle-kit generate 的结果；开发期简化流程）
const DDL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user_idx ON sessions(user_id);

CREATE TABLE IF NOT EXISTS drinks (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  abv REAL NOT NULL,
  default_volume_ml INTEGER NOT NULL,
  kcal_per_100ml REAL NOT NULL,
  default_price REAL,
  icon TEXT,
  is_favorite INTEGER NOT NULL DEFAULT 0,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);
CREATE INDEX IF NOT EXISTS drinks_user_idx ON drinks(user_id);
CREATE INDEX IF NOT EXISTS drinks_updated_idx ON drinks(user_id, updated_at);

CREATE TABLE IF NOT EXISTS entries (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  drink_id TEXT NOT NULL,
  drink_snapshot TEXT NOT NULL,
  volume_ml INTEGER NOT NULL,
  price REAL,
  consumed_at INTEGER NOT NULL,
  note TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  deleted_at INTEGER
);
CREATE INDEX IF NOT EXISTS entries_user_consumed_idx ON entries(user_id, consumed_at);
CREATE INDEX IF NOT EXISTS entries_user_updated_idx ON entries(user_id, updated_at);

CREATE TABLE IF NOT EXISTS settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  unit_definition_g REAL NOT NULL DEFAULT 10,
  daily_limit_units REAL,
  weekly_limit_units REAL,
  guideline TEXT,
  currency TEXT NOT NULL DEFAULT 'CNY',
  week_starts_on INTEGER NOT NULL DEFAULT 1,
  theme TEXT NOT NULL DEFAULT 'auto',
  updated_at INTEGER NOT NULL
);
`

export function initSchema(): void {
  sqlite.exec(DDL)
}
