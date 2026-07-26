import { defineStore } from 'pinia'
import { ref } from 'vue'
import type { Drink } from '@/types'
import {
  listActiveDrinks,
  addDrink as dbAddDrink,
  updateDrink as dbUpdateDrink,
  softDeleteDrink as dbDeleteDrink,
} from '@/db'
import { scheduleSync } from '@/utils/syncBus'

export const useDrinksStore = defineStore('drinks', () => {
  const drinks = ref<Drink[]>([])
  const loaded = ref(false)

  async function load() {
    drinks.value = await listActiveDrinks()
    loaded.value = true
  }

  async function add(d: Omit<Drink, 'id' | 'created_at' | 'updated_at' | 'deleted_at'>) {
    const created = await dbAddDrink(d)
    drinks.value.push(created)
    scheduleSync()
    return created
  }

  async function update(id: string, patch: Partial<Drink>) {
    await dbUpdateDrink(id, patch)
    const idx = drinks.value.findIndex((x) => x.id === id)
    if (idx >= 0) drinks.value[idx] = { ...drinks.value[idx], ...patch, updated_at: Date.now() }
    scheduleSync()
  }

  async function remove(id: string) {
    await dbDeleteDrink(id)
    drinks.value = drinks.value.filter((d) => d.id !== id)
    scheduleSync()
  }

  function byId(id: string): Drink | undefined {
    return drinks.value.find((d) => d.id === id)
  }

  return { drinks, loaded, load, add, update, remove, byId }
})
