// 同步路由：pull（拉服务器变更） + push（推本地变更）
// 策略：last-write-wins by updated_at

import { Hono } from 'hono'
import { zValidator } from '@hono/zod-validator'
import { z } from 'zod'
import { and, eq, gt } from 'drizzle-orm'
import { schema } from '../db/client.js'
import { requireAuth } from '../middleware/auth.js'
import type { AppEnv } from '../env.js'

// —— Zod schemas ——

const drinkPayload = z.object({
  id: z.string(),
  name: z.string().min(1).max(80),
  category: z.string().min(1).max(20),
  abv: z.number().min(0).max(1),
  default_volume_ml: z.number().int().positive().max(5000),
  kcal_per_100ml: z.number().min(0).max(500),
  default_price: z.number().min(0).max(100000).nullable(),
  icon: z.string().max(20).nullable(),
  is_favorite: z.number().int().min(0).max(1),
  sort_order: z.number().int(),
  created_at: z.number().int(),
  updated_at: z.number().int(),
  deleted_at: z.number().int().nullable(),
})

const drinkSnapshotSchema = z.object({
  name: z.string(),
  category: z.string(),
  abv: z.number(),
  kcal_per_100ml: z.number(),
})

const entryPayload = z.object({
  id: z.string(),
  drink_id: z.string(),
  drink_snapshot: drinkSnapshotSchema,
  volume_ml: z.number().int().positive().max(10000),
  price: z.number().min(0).max(1000000).nullable(),
  consumed_at: z.number().int(),
  note: z.string().max(1000).nullable(),
  created_at: z.number().int(),
  updated_at: z.number().int(),
  deleted_at: z.number().int().nullable(),
})

const settingsPayload = z.object({
  unit_definition_g: z.number().min(1).max(50),
  daily_limit_units: z.number().min(0).max(100).nullable(),
  weekly_limit_units: z.number().min(0).max(1000).nullable(),
  guideline: z.string().max(20).nullable(),
  currency: z.string().max(10),
  week_starts_on: z.number().int().min(0).max(1),
  theme: z.string().max(20),
  updated_at: z.number().int(),
})

const pushBody = z.object({
  drinks: z.array(drinkPayload).max(1000).optional(),
  entries: z.array(entryPayload).max(2000).optional(),
  settings: settingsPayload.optional(),
})

// —— routes ——

export const syncRoutes = new Hono<AppEnv>()

syncRoutes.get('/pull', requireAuth, async (c) => {
  const uid = c.get('user_id')
  const since = Number(c.req.query('since') ?? 0) || 0
  const db = c.get('db')

  const [dks, ens, st] = await Promise.all([
    db
      .select()
      .from(schema.drinks)
      .where(and(eq(schema.drinks.user_id, uid), gt(schema.drinks.updated_at, since))),
    db
      .select()
      .from(schema.entries)
      .where(and(eq(schema.entries.user_id, uid), gt(schema.entries.updated_at, since))),
    db.select().from(schema.settings).where(eq(schema.settings.user_id, uid)).get(),
  ])

  // entry 的 drink_snapshot 存的是 JSON 字符串，解出来
  const entries = ens.map((e) => ({
    ...e,
    drink_snapshot: JSON.parse(e.drink_snapshot as string),
  }))

  return c.json({
    server_time: Date.now(),
    drinks: dks,
    entries,
    settings: st && st.updated_at > since ? st : null,
  })
})

syncRoutes.post('/push', requireAuth, zValidator('json', pushBody), async (c) => {
  const uid = c.get('user_id')
  const body = c.req.valid('json')
  const db = c.get('db')

  // drinks upsert（LWW）
  if (body.drinks?.length) {
    for (const d of body.drinks) {
      const existing = await db
        .select({ updated_at: schema.drinks.updated_at })
        .from(schema.drinks)
        .where(and(eq(schema.drinks.id, d.id), eq(schema.drinks.user_id, uid)))
        .get()
      if (existing && existing.updated_at >= d.updated_at) continue // 服务器更新，拒绝
      const row = { ...d, user_id: uid }
      if (existing) {
        await db.update(schema.drinks).set(row).where(and(eq(schema.drinks.id, d.id), eq(schema.drinks.user_id, uid)))
      } else {
        await db.insert(schema.drinks).values(row)
      }
    }
  }

  // entries upsert
  if (body.entries?.length) {
    for (const e of body.entries) {
      const existing = await db
        .select({ updated_at: schema.entries.updated_at })
        .from(schema.entries)
        .where(and(eq(schema.entries.id, e.id), eq(schema.entries.user_id, uid)))
        .get()
      if (existing && existing.updated_at >= e.updated_at) continue
      const row = {
        ...e,
        user_id: uid,
        drink_snapshot: JSON.stringify(e.drink_snapshot),
      }
      if (existing) {
        await db.update(schema.entries).set(row).where(and(eq(schema.entries.id, e.id), eq(schema.entries.user_id, uid)))
      } else {
        await db.insert(schema.entries).values(row)
      }
    }
  }

  // settings upsert
  if (body.settings) {
    const s = body.settings
    const existing = await db.select().from(schema.settings).where(eq(schema.settings.user_id, uid)).get()
    if (!existing || existing.updated_at < s.updated_at) {
      const row = { ...s, user_id: uid }
      if (existing) {
        await db.update(schema.settings).set(row).where(eq(schema.settings.user_id, uid))
      } else {
        await db.insert(schema.settings).values(row)
      }
    }
  }

  return c.json({ ok: true, server_time: Date.now() })
})
