// Cloudflare Workers bindings 类型定义
// wrangler.jsonc 中配置的变量和资源绑定在此声明

import type { DrizzleD1Database } from 'drizzle-orm/d1'
import type * as schema from './db/schema.js'

export interface Bindings {
  /** D1 数据库绑定（wrangler.jsonc: d1_databases.binding） */
  DB: D1Database
  /** 静态资源绑定，用于 SPA 路由回退（wrangler.jsonc: assets.binding） */
  ASSETS: Fetcher
  /** 邀请码（多个用逗号分隔）；留空 = 关闭注册；* = 完全开放 */
  INVITE_CODES?: string
  /** Session Cookie 名 */
  SESSION_COOKIE?: string
  /** Session 有效期（秒） */
  SESSION_TTL_SECONDS?: string
  /** CORS 允许来源（逗号分隔），仅本地开发前后端分离时需要 */
  CORS_ORIGINS?: string
  /** production 时 Session Cookie 加 Secure */
  NODE_ENV?: string
}

export interface Variables {
  db: DrizzleD1Database<typeof schema>
  user_id: string
}

export type AppEnv = {
  Bindings: Bindings
  Variables: Variables
}
