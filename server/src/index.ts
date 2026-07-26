import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { logger } from 'hono/logger'
import 'dotenv/config'
import { initSchema } from './db/client.js'
import { authRoutes } from './routes/auth.js'
import { syncRoutes } from './routes/sync.js'

initSchema()

const app = new Hono()

app.use('*', logger())

const origins = (process.env.CORS_ORIGINS ?? 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)

app.use(
  '/api/*',
  cors({
    origin: origins,
    credentials: true,
    allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Cookie'],
  }),
)

app.get('/api/health', (c) => c.json({ ok: true, server_time: Date.now() }))

app.route('/api/auth', authRoutes)
app.route('/api/sync', syncRoutes)

// 404 fallthrough for /api
app.notFound((c) => c.json({ error: 'not_found' }, 404))
app.onError((err, c) => {
  console.error('[error]', err)
  return c.json({ error: 'internal_error', message: err.message }, 500)
})

const port = Number(process.env.PORT ?? 8787)
serve({ fetch: app.fetch, port }, (info) => {
  console.log(`✔ server listening on http://localhost:${info.port}`)
  console.log(`  CORS origins: ${origins.join(', ')}`)
  console.log(`  DB: ${process.env.DB_PATH ?? './data/app.db'}`)
})
