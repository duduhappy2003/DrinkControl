import { Hono } from 'hono'
import { setCookie, deleteCookie } from 'hono/cookie'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { v7 as uuidv7 } from 'uuid'
import { schema } from '../db/client.js'
import { hashPassword, verifyPassword } from '../utils/password.js'
import { newSessionId, sessionTtlMs } from '../utils/session.js'
import { checkInvite } from '../utils/invite.js'
import { requireAuth } from '../middleware/auth.js'
import type { AppEnv } from '../env.js'

const emailSchema = z.string().email().max(200).toLowerCase().trim()
const passwordSchema = z.string().min(8).max(200)

const registerBody = z.object({
  email: emailSchema,
  password: passwordSchema,
  invite: z.string().max(200).optional(),
})

const loginBody = z.object({
  email: emailSchema,
  password: passwordSchema,
})

const changePasswordBody = z.object({
  old_password: passwordSchema,
  new_password: passwordSchema,
})

const cookieName = (c: { env: AppEnv['Bindings'] }) => c.env.SESSION_COOKIE ?? 'drinkcontrol_sid'
const isProd = (c: { env: AppEnv['Bindings'] }) => c.env.NODE_ENV === 'production'

function setSessionCookie(c: Parameters<typeof setCookie>[0], name: string, sid: string, ttlMs: number, secure: boolean) {
  setCookie(c, name, sid, {
    httpOnly: true,
    secure,
    sameSite: 'Lax',
    path: '/',
    maxAge: Math.floor(ttlMs / 1000),
  })
}

export const authRoutes = new Hono<AppEnv>()

authRoutes.post('/register', zValidator('json', registerBody), async (c) => {
  const { email, password, invite } = c.req.valid('json')
  if (!checkInvite(invite, c.env.INVITE_CODES)) {
    return c.json({ error: 'invalid_invite' }, 403)
  }
  const db = c.get('db')
  const exists = await db.select().from(schema.users).where(eq(schema.users.email, email)).get()
  if (exists) return c.json({ error: 'email_taken' }, 409)
  const now = Date.now()
  const id = uuidv7()
  const hash = await hashPassword(password)
  await db.insert(schema.users).values({
    id,
    email,
    password_hash: hash,
    created_at: now,
    updated_at: now,
  })
  await db.insert(schema.settings).values({
    user_id: id,
    unit_definition_g: 10,
    daily_limit_units: 2,
    weekly_limit_units: 14,
    guideline: 'who',
    currency: 'CNY',
    week_starts_on: 1,
    theme: 'auto',
    updated_at: now,
  })
  const sid = newSessionId()
  const ttl = sessionTtlMs(c.env.SESSION_TTL_SECONDS)
  await db.insert(schema.sessions).values({
    id: sid,
    user_id: id,
    expires_at: now + ttl,
    created_at: now,
  })
  setSessionCookie(c, cookieName(c), sid, ttl, isProd(c))
  return c.json({ ok: true, user: { id, email } })
})

authRoutes.post('/login', zValidator('json', loginBody), async (c) => {
  const { email, password } = c.req.valid('json')
  const db = c.get('db')
  const u = await db.select().from(schema.users).where(eq(schema.users.email, email)).get()
  if (!u) return c.json({ error: 'invalid_credentials' }, 401)
  const ok = await verifyPassword(u.password_hash, password)
  if (!ok) return c.json({ error: 'invalid_credentials' }, 401)
  const now = Date.now()
  const sid = newSessionId()
  const ttl = sessionTtlMs(c.env.SESSION_TTL_SECONDS)
  await db.insert(schema.sessions).values({
    id: sid,
    user_id: u.id,
    expires_at: now + ttl,
    created_at: now,
  })
  setSessionCookie(c, cookieName(c), sid, ttl, isProd(c))
  return c.json({ ok: true, user: { id: u.id, email: u.email } })
})

authRoutes.post('/logout', requireAuth, async (c) => {
  const name = cookieName(c)
  const cookieHeader = c.req.header('cookie') ?? ''
  const m = cookieHeader.split(';').map((s) => s.trim()).find((s) => s.startsWith(name + '='))
  if (m) {
    const val = m.slice(name.length + 1)
    await c.get('db').delete(schema.sessions).where(eq(schema.sessions.id, val))
  }
  deleteCookie(c, name, { path: '/' })
  return c.json({ ok: true })
})

authRoutes.get('/me', requireAuth, async (c) => {
  const uid = c.get('user_id')
  const u = await c.get('db').select().from(schema.users).where(eq(schema.users.id, uid)).get()
  if (!u) return c.json({ error: 'not_found' }, 404)
  return c.json({ user: { id: u.id, email: u.email } })
})

authRoutes.post('/change-password', requireAuth, zValidator('json', changePasswordBody), async (c) => {
  const uid = c.get('user_id')
  const { old_password, new_password } = c.req.valid('json')
  const db = c.get('db')
  const u = await db.select().from(schema.users).where(eq(schema.users.id, uid)).get()
  if (!u) return c.json({ error: 'not_found' }, 404)
  const ok = await verifyPassword(u.password_hash, old_password)
  if (!ok) return c.json({ error: 'invalid_credentials' }, 401)
  const hash = await hashPassword(new_password)
  await db
    .update(schema.users)
    .set({ password_hash: hash, updated_at: Date.now() })
    .where(eq(schema.users.id, uid))
  // 修改密码后，除当前 session 外的其他 session 全部失效
  await db.delete(schema.sessions).where(eq(schema.sessions.user_id, uid))
  const sid = newSessionId()
  const ttl = sessionTtlMs(c.env.SESSION_TTL_SECONDS)
  await db.insert(schema.sessions).values({
    id: sid,
    user_id: uid,
    expires_at: Date.now() + ttl,
    created_at: Date.now(),
  })
  setSessionCookie(c, cookieName(c), sid, ttl, isProd(c))
  return c.json({ ok: true })
})

authRoutes.post('/delete-account', requireAuth, zValidator('json', z.object({ password: passwordSchema })), async (c) => {
  const uid = c.get('user_id')
  const { password } = c.req.valid('json')
  const db = c.get('db')
  const u = await db.select().from(schema.users).where(eq(schema.users.id, uid)).get()
  if (!u) return c.json({ error: 'not_found' }, 404)
  const ok = await verifyPassword(u.password_hash, password)
  if (!ok) return c.json({ error: 'invalid_credentials' }, 401)
  // 级联删除：sessions / drinks / entries / settings 都通过 FK ON DELETE CASCADE 自动清理
  await db.delete(schema.users).where(eq(schema.users.id, uid))
  deleteCookie(c, cookieName(c), { path: '/' })
  return c.json({ ok: true })
})
