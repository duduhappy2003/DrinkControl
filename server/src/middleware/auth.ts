// 鉴权中间件：读取 cookie 里的 session id → 查 DB → 挂 user 到 context
import type { Context, Next } from 'hono'
import { getCookie } from 'hono/cookie'
import { eq } from 'drizzle-orm'
import { db, schema } from '../db/client.js'

export interface AuthedVars {
  user_id: string
}

export async function requireAuth(c: Context<{ Variables: AuthedVars }>, next: Next) {
  const sid = getCookie(c, process.env.SESSION_COOKIE ?? 'drinkcontrol_sid')
  if (!sid) return c.json({ error: 'unauthenticated' }, 401)
  const row = await db.select().from(schema.sessions).where(eq(schema.sessions.id, sid)).get()
  if (!row) return c.json({ error: 'unauthenticated' }, 401)
  if (row.expires_at < Date.now()) {
    await db.delete(schema.sessions).where(eq(schema.sessions.id, sid))
    return c.json({ error: 'session_expired' }, 401)
  }
  c.set('user_id', row.user_id)
  await next()
}
