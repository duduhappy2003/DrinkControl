// IndexedDB 数据层（Dexie）
// 未登录 = 唯一存储；登录后 = 本地缓存 + 云同步（下阶段接入）

import Dexie, { type Table } from 'dexie'
import { v7 as uuidv7 } from 'uuid'
import type { Drink, Entry, Settings } from '@/types'
import { BUILTIN_DRINKS } from '@/data/seed'

export class AppDB extends Dexie {
  drinks!: Table<Drink, string>
  entries!: Table<Entry, string>
  settings!: Table<Settings, string>

  constructor() {
    super('drinkcontrol')
    // v1: 初始 schema
    this.version(1).stores({
      // & = 主键；索引在 & 之后列出；未列出的字段不建索引也能存
      drinks: '&id, user_id, category, is_favorite, deleted_at, updated_at',
      entries: '&id, user_id, drink_id, consumed_at, deleted_at, updated_at',
      settings: '&user_id',
    })
  }
}

export const db = new AppDB()

// 未登录用户的固定 user_id（存 settings 用）
export const LOCAL_USER_ID = 'local'

/**
 * 应用启动时初始化：seed 内置饮品 + 默认设置
 * 幂等：只在库空时插入
 */
export async function initDB(): Promise<void> {
  // seed 内置饮品
  const drinkCount = await db.drinks.count()
  if (drinkCount === 0) {
    const now = Date.now()
    const seed: Drink[] = BUILTIN_DRINKS.map((d, idx) => ({
      id: uuidv7(),
      user_id: null,
      is_favorite: 0,
      sort_order: idx,
      created_at: now,
      updated_at: now,
      deleted_at: null,
      ...d,
    }))
    await db.drinks.bulkAdd(seed)
  }

  // 默认设置
  const s = await db.settings.get(LOCAL_USER_ID)
  if (!s) {
    await db.settings.add({
      user_id: LOCAL_USER_ID,
      unit_definition_g: 10,
      daily_limit_units: 2,
      weekly_limit_units: 14,
      guideline: 'who',
      currency: 'CNY',
      week_starts_on: 1,
      theme: 'auto',
      updated_at: Date.now(),
    })
  }
}

// —— 查询 & 写入 helper ——

export function newId(): string {
  return uuidv7()
}

export async function listActiveDrinks(): Promise<Drink[]> {
  return db.drinks.filter((d) => !d.deleted_at).toArray()
}

export async function listEntriesInRange(from: number, to: number): Promise<Entry[]> {
  return db.entries
    .where('consumed_at')
    .between(from, to, true, true)
    .filter((e) => !e.deleted_at)
    .toArray()
}

export async function listRecentEntries(limit = 10): Promise<Entry[]> {
  const all = await db.entries.orderBy('consumed_at').reverse().limit(limit * 2).toArray()
  return all.filter((e) => !e.deleted_at).slice(0, limit)
}

/**
 * 返回最近一次饮酒的时间戳（软删除排除）；从未有过则返回 null。
 */
export async function lastEntryTime(): Promise<number | null> {
  const latest = await db.entries
    .orderBy('consumed_at')
    .reverse()
    .filter((e) => !e.deleted_at)
    .first()
  return latest ? latest.consumed_at : null
}

export async function addEntry(e: Omit<Entry, 'id' | 'created_at' | 'updated_at' | 'deleted_at'>): Promise<Entry> {
  const now = Date.now()
  const full: Entry = {
    id: newId(),
    created_at: now,
    updated_at: now,
    deleted_at: null,
    ...e,
  }
  await db.entries.add(full)
  return full
}

export async function updateEntry(id: string, patch: Partial<Entry>): Promise<void> {
  await db.entries.update(id, { ...patch, updated_at: Date.now() })
}

export async function softDeleteEntry(id: string): Promise<void> {
  await db.entries.update(id, { deleted_at: Date.now(), updated_at: Date.now() })
}

export async function addDrink(d: Omit<Drink, 'id' | 'created_at' | 'updated_at' | 'deleted_at'>): Promise<Drink> {
  const now = Date.now()
  const full: Drink = {
    id: newId(),
    created_at: now,
    updated_at: now,
    deleted_at: null,
    ...d,
  }
  await db.drinks.add(full)
  return full
}

export async function updateDrink(id: string, patch: Partial<Drink>): Promise<void> {
  await db.drinks.update(id, { ...patch, updated_at: Date.now() })
}

export async function softDeleteDrink(id: string): Promise<void> {
  await db.drinks.update(id, { deleted_at: Date.now(), updated_at: Date.now() })
}

export async function getSettings(): Promise<Settings> {
  const s = await db.settings.get(LOCAL_USER_ID)
  if (!s) throw new Error('Settings not initialized')
  return s
}

export async function updateSettings(patch: Partial<Settings>): Promise<void> {
  await db.settings.update(LOCAL_USER_ID, { ...patch, updated_at: Date.now() })
}

// —— 数据导入 / 导出 ——

export interface FullBackup {
  version: 1
  exported_at: number
  drinks: Drink[]
  entries: Entry[]
  settings: Settings
}

export async function exportAll(): Promise<FullBackup> {
  const [drinks, entries, settings] = await Promise.all([
    db.drinks.toArray(),
    db.entries.toArray(),
    db.settings.get(LOCAL_USER_ID),
  ])
  return {
    version: 1,
    exported_at: Date.now(),
    drinks,
    entries,
    settings: settings!,
  }
}

export async function importAll(backup: FullBackup): Promise<void> {
  if (backup.version !== 1) throw new Error('不兼容的备份版本')
  await db.transaction('rw', db.drinks, db.entries, db.settings, async () => {
    await db.drinks.clear()
    await db.entries.clear()
    await db.settings.clear()
    await db.drinks.bulkAdd(backup.drinks)
    await db.entries.bulkAdd(backup.entries)
    await db.settings.add(backup.settings)
  })
}

export async function clearAll(): Promise<void> {
  await db.transaction('rw', db.drinks, db.entries, db.settings, async () => {
    await db.drinks.clear()
    await db.entries.clear()
    await db.settings.clear()
  })
}
