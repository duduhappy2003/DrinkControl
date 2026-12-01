import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Entry } from '@/types'
import {
  addEntry as dbAddEntry,
  updateEntry as dbUpdateEntry,
  softDeleteEntry as dbDeleteEntry,
  listEntriesInRange,
  listRecentEntries,
  lastEntryTime as dbLastEntryTime,
} from '@/db'
import { scheduleSync } from '@/utils/syncBus'

export const useEntriesStore = defineStore('entries', () => {
  const recent = ref<Entry[]>([])
  const loaded = ref(false)
  const lastAt = ref<number | null>(null)

  async function loadRecent(limit = 10) {
    recent.value = await listRecentEntries(limit)
    lastAt.value = await dbLastEntryTime()
    loaded.value = true
  }

  async function loadRange(from: number, to: number): Promise<Entry[]> {
    return listEntriesInRange(from, to)
  }

  async function add(e: Omit<Entry, 'id' | 'created_at' | 'updated_at' | 'deleted_at'>) {
    const created = await dbAddEntry(e)
    await loadRecent()
    scheduleSync()
    return created
  }

  async function update(id: string, patch: Partial<Entry>) {
    await dbUpdateEntry(id, patch)
    await loadRecent()
    scheduleSync()
  }

  async function remove(id: string) {
    await dbDeleteEntry(id)
    await loadRecent()
    scheduleSync()
  }

  /** 软删除后 30 天内可恢复（撤销删除） */
  async function restore(id: string) {
    await dbUpdateEntry(id, { deleted_at: null })
    await loadRecent()
    scheduleSync()
  }

  return { recent, loaded, lastAt, loadRecent, loadRange, add, update, remove, restore }
})
