import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Settings } from '@/types'
import { getSettings, updateSettings as dbUpdateSettings, initDB } from '@/db'
import { scheduleSync } from '@/utils/syncBus'

export const useSettingsStore = defineStore('settings', () => {
  const settings = ref<Settings | null>(null)
  const loaded = ref(false)

  async function load() {
    await initDB()
    settings.value = await getSettings()
    loaded.value = true
    applyTheme()
  }

  async function update(patch: Partial<Settings>) {
    if (!settings.value) return
    await dbUpdateSettings(patch)
    settings.value = { ...settings.value, ...patch, updated_at: Date.now() }
    applyTheme()
    scheduleSync()
  }

  function applyTheme() {
    const t = settings.value?.theme ?? 'auto'
    const root = document.documentElement
    let dark = false
    if (t === 'dark') dark = true
    else if (t === 'light') dark = false
    else dark = window.matchMedia('(prefers-color-scheme: dark)').matches
    root.classList.toggle('dark', dark)
  }

  const unitDefG = computed(() => settings.value?.unit_definition_g ?? 10)
  const currency = computed(() => settings.value?.currency ?? 'CNY')
  const weekStart = computed<0 | 1>(() => (settings.value?.week_starts_on ?? 1) as 0 | 1)
  const dailyLimit = computed(() => settings.value?.daily_limit_units ?? null)
  const weeklyLimit = computed(() => settings.value?.weekly_limit_units ?? null)

  return {
    settings,
    loaded,
    load,
    update,
    unitDefG,
    currency,
    weekStart,
    dailyLimit,
    weeklyLimit,
  }
})
