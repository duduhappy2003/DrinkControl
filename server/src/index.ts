// Cloudflare Workers 入口
// 前端静态资源由 Workers Static Assets 直接服务（见 wrangler.jsonc assets），
// Worker 只处理 /api/*；非 API 路径回退到 ASSETS（SPA 路由 fallback）

import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import { createDb } from './db/client.js'
import { authRoutes } from './routes/auth.js'
import { syncRoutes } from './routes/sync.js'
import type { AppEnv } from './env.js'

const app = new Hono<AppEnv>()

app.use('*', logger())

// 每个请求从 D1 binding 创建 drizzle 实例（包装层创建开销可忽略）
app.use('/api/*', async (c, next) => {
  c.set('db', createDb(c.env.DB))
  await next()
})

// CORS：仅本地开发前后端分离时有用（vite proxy 同源时不会触发）
app.use(
  '/api/*',
  async (c, next) => {
    const origins = (c.env.CORS_ORIGINS ?? 'http://localhost:5173')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
    return cors({
      origin: origins,
      credentials: true,
      allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Cookie'],
    })(c, next)
  },
)

app.get('/api/health', (c) => c.json({ ok: true, server_time: Date.now() }))

app.route('/api/auth', authRoutes)
app.route('/api/sync', syncRoutes)

// API 404
app.all('/api/*', (c) => c.json({ error: 'not_found' }, 404))

// 非 API 路径（SPA 深链接如 /stats 刷新）→ 交给静态资源层，
// 未命中文件时由 not_found_handling: single-page-application 返回 index.html
app.all('*', (c) => c.env.ASSETS.fetch(c.req.raw))

app.onError((err, c) => {
  console.error('[error]', err)
  return c.json({ error: 'internal_error', message: err.message }, 500)
})

export default {
  fetch: app.fetch,
}
