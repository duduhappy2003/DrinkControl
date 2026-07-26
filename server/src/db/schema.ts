// Drizzle schema — 对齐 docs/DATA_MODEL.md
// 时间戳字段类型：INTEGER，存 Unix 毫秒

import { sqliteTable, text, integer, real, index } from 'drizzle-orm/sqlite-core'

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  password_hash: text('password_hash').notNull(),
  created_at: integer('created_at').notNull(),
  updated_at: integer('updated_at').notNull(),
})

export const sessions = sqliteTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    user_id: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expires_at: integer('expires_at').notNull(),
    created_at: integer('created_at').notNull(),
  },
  (t) => ({
    userIdx: index('sessions_user_idx').on(t.user_id),
  }),
)

export const drinks = sqliteTable(
  'drinks',
  {
    id: text('id').primaryKey(),
    user_id: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    category: text('category').notNull(),
    abv: real('abv').notNull(),
    default_volume_ml: integer('default_volume_ml').notNull(),
    kcal_per_100ml: real('kcal_per_100ml').notNull(),
    default_price: real('default_price'),
    icon: text('icon'),
    is_favorite: integer('is_favorite').notNull().default(0),
    sort_order: integer('sort_order').notNull().default(0),
    created_at: integer('created_at').notNull(),
    updated_at: integer('updated_at').notNull(),
    deleted_at: integer('deleted_at'),
  },
  (t) => ({
    userIdx: index('drinks_user_idx').on(t.user_id),
    updatedIdx: index('drinks_updated_idx').on(t.user_id, t.updated_at),
  }),
)

export const entries = sqliteTable(
  'entries',
  {
    id: text('id').primaryKey(),
    user_id: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    drink_id: text('drink_id').notNull(),
    drink_snapshot: text('drink_snapshot').notNull(), // JSON string
    volume_ml: integer('volume_ml').notNull(),
    price: real('price'),
    consumed_at: integer('consumed_at').notNull(),
    note: text('note'),
    created_at: integer('created_at').notNull(),
    updated_at: integer('updated_at').notNull(),
    deleted_at: integer('deleted_at'),
  },
  (t) => ({
    userConsumedIdx: index('entries_user_consumed_idx').on(t.user_id, t.consumed_at),
    userUpdatedIdx: index('entries_user_updated_idx').on(t.user_id, t.updated_at),
  }),
)

export const settings = sqliteTable('settings', {
  user_id: text('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  unit_definition_g: real('unit_definition_g').notNull().default(10),
  daily_limit_units: real('daily_limit_units'),
  weekly_limit_units: real('weekly_limit_units'),
  guideline: text('guideline'),
  currency: text('currency').notNull().default('CNY'),
  week_starts_on: integer('week_starts_on').notNull().default(1),
  theme: text('theme').notNull().default('auto'),
  updated_at: integer('updated_at').notNull(),
})

export type User = typeof users.$inferSelect
export type Session = typeof sessions.$inferSelect
export type Drink = typeof drinks.$inferSelect
export type Entry = typeof entries.$inferSelect
export type SettingsRow = typeof settings.$inferSelect
