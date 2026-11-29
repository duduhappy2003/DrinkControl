// 鉴权中间件：读取 cookie 里的 session id → 查 DB → 挂 user 到 context
import type { Context, Next } from 'hono'
import { getCookie } from 'hono/cookie'
import { eq } from 'drizzle-orm'
import { schema } from '../db/client.js'
import type { AppEnv } from '../env.js'

export async function requireAuth(c: Context<AppEnv>, next: Next) {
  const sid = getCookie(c, c.env.SESSION_COOKIE ?? 'drinkcontrol_sid')
  if (!sid) return c.json({ error: 'unauthenticated' }, 401)
  const db = c.get('db')
  const row = await db.select().from(schema.sessions).where(eq(schema.sessions.id, sid)).get()
  if (!row) return c.json({ error: 'unauthenticated' }, 401)
  if (row.expires_at < Date.now()) {
    await db.delete(schema.sessions).where(eq(schema.sessions.id, sid))
    return c.json({ error: 'session_expired' }, 401)
  }
  c.set('user_id', row.user_id)
  await next()
}
