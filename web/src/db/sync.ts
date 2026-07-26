// 本地 ↔ 服务器 同步核心逻辑

import { db, LOCAL_USER_ID } from '@/db'
import { syncApi } from '@/api/sync'
import type { Drink, Entry, Settings } from '@/types'

/**
 * 首次登录时：把所有 user_id === null 的记录改为当前登录用户 id
 * （本地"匿名"数据合并进登录账号）
 * 然后上传给服务器
 */
export async function uploadLocalOrphans(): Promise<void> {
  const orphanDrinks = await db.drinks.filter((d) => d.user_id === null).toArray()
  const orphanEntries = await db.entries.filter((e) => e.user_id === null).toArray()

  // 内置饮品（user_id=null）不上传 —— 它们只是种子，用户没修改过
  // 但如果用户复制过（新增的自定义），user_id 应该已经不是 null 了
  // 保险起见，我们只上传 "曾被用户使用过" 的饮品：即被 entries 引用的
  const referencedDrinkIds = new Set(orphanEntries.map((e) => e.drink_id))
  const drinksToUpload = orphanDrinks.filter((d) => referencedDrinkIds.has(d.id))

  // 更新本地：orphan 记录标注归属，把 user_id 从 null 改为 "pending"
  // 但由于服务器只关心 payload 里的字段，我们其实不需要动 IndexedDB 里的 user_id
  // 保持本地 user_id === null 表示"这条记录已同步"更合适反而复杂 ——
  // 简化：把 orphan entry 的 user_id 就地改为 LOCAL_USER_ID (占位)，之后 push
  const now = Date.now()
  if (drinksToUpload.length || orphanEntries.length) {
    await db.transaction('rw', db.drinks, db.entries, async () => {
      for (const d of drinksToUpload) {
        await db.drinks.update(d.id, { user_id: LOCAL_USER_ID, updated_at: now })
      }
      for (const e of orphanEntries) {
        await db.entries.update(e.id, { user_id: LOCAL_USER_ID, updated_at: now })
      }
    })
  }
}

/**
 * 拉服务器变更 → 合并到本地
 * 返回 server_time（用作下次同步的 since 锚点）
 */
export async function pullFromServer(since: number): Promise<number> {
  const r = await syncApi.pull(since)

  await db.transaction('rw', db.drinks, db.entries, db.settings, async () => {
    // drinks: LWW 合并
    for (const d of r.drinks) {
      const local = await db.drinks.get(d.id)
      if (!local || (local.updated_at ?? 0) < d.updated_at) {
        await db.drinks.put(d)
      }
    }
    // entries: 同样 LWW
    for (const e of r.entries) {
      const local = await db.entries.get(e.id)
      if (!local || (local.updated_at ?? 0) < e.updated_at) {
        await db.entries.put(e)
      }
    }
    // settings：唯一一条，若服务器版本更新则覆盖
    if (r.settings) {
      const local = await db.settings.get(LOCAL_USER_ID)
      if (!local || local.updated_at < r.settings.updated_at) {
        await db.settings.put({
          ...r.settings,
          user_id: LOCAL_USER_ID, // 本地始终用固定 key
        })
      }
    }
  })

  return r.server_time
}

/**
 * 把本地"自上次同步以来"的变更推送到服务器
 */
export async function pushToServer(since: number): Promise<void> {
  const changedDrinks = await db.drinks.filter((d) => (d.updated_at ?? 0) > since && d.user_id !== null).toArray()
  const changedEntries = await db.entries
    .filter((e) => (e.updated_at ?? 0) > since && e.user_id !== null)
    .toArray()
  const settings = await db.settings.get(LOCAL_USER_ID)

  const payload: {
    drinks?: Drink[]
    entries?: Entry[]
    settings?: Omit<Settings, 'user_id'>
  } = {}
  if (changedDrinks.length) payload.drinks = changedDrinks
  if (changedEntries.length) payload.entries = changedEntries
  if (settings && settings.updated_at > since) {
    const { user_id: _uid, ...rest } = settings
    void _uid
    payload.settings = rest
  }

  if (!payload.drinks && !payload.entries && !payload.settings) return
  await syncApi.push(payload)
}

/**
 * 一轮完整同步：先 push 再 pull（先把本地变更让服务器知道，再拉服务器权威结果）
 * 返回新的 since 锚点
 */
export async function runFullSync(since: number): Promise<number> {
  await pushToServer(since)
  const newAnchor = await pullFromServer(since)
  return newAnchor
}
