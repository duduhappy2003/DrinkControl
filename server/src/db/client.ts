// 数据库访问 — Cloudflare D1（跑在 Cloudflare 边缘的 SQLite）
// Drizzle 官方支持 D1，表结构与原 better-sqlite3 方案完全一致（见 migrations/）
// 建表不再在代码里执行，统一走 wrangler d1 migrations

import { drizzle, type DrizzleD1Database } from 'drizzle-orm/d1'
import * as schema from './schema.js'

export function createDb(d1: D1Database): DrizzleD1Database<typeof schema> {
  return drizzle(d1, { schema })
}

export { schema }
