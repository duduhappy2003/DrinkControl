// 账号状态 store
// 组合登录、登出、当前用户信息，以及 sync 触发

import { defineStore } from 'pinia'
import { ref } from 'vue'
import { authApi, type AuthUser } from '@/api/auth'
import { runFullSync, uploadLocalOrphans } from '@/db/sync'
import { useDrinksStore } from './drinks'
import { useEntriesStore } from './entries'
import { useSettingsStore } from './settings'

const LAST_SYNC_KEY = 'drinkcontrol:last_sync_at'

export const useAccountStore = defineStore('account', () => {
  const user = ref<AuthUser | null>(null)
  const checked = ref(false) // 是否已经问过 /me
  const syncing = ref(false)
  const lastSyncAt = ref<number>(Number(localStorage.getItem(LAST_SYNC_KEY) ?? 0))

  async function refreshMe() {
    try {
      const r = await authApi.me()
      user.value = r.user
    } catch {
      user.value = null
    } finally {
      checked.value = true
    }
  }

  async function login(email: string, password: string) {
    const r = await authApi.login(email, password)
    user.value = r.user
    // 登录后先把本地孤儿数据（user_id=null）关联到当前账号并上传
    await uploadLocalOrphans()
    await sync()
  }

  async function register(email: string, password: string, invite: string) {
    const r = await authApi.register(email, password, invite)
    user.value = r.user
    await uploadLocalOrphans()
    await sync()
  }

  async function logout() {
    try {
      await authApi.logout()
    } catch {
      // 忽略登出接口的错误，本地状态也要清
    }
    user.value = null
    localStorage.removeItem(LAST_SYNC_KEY)
    lastSyncAt.value = 0
  }

  async function sync() {
    if (!user.value || syncing.value) return
    syncing.value = true
    try {
      const nextAnchor = await runFullSync(lastSyncAt.value)
      if (nextAnchor > 0) {
        lastSyncAt.value = nextAnchor
        localStorage.setItem(LAST_SYNC_KEY, String(nextAnchor))
      }
      // 同步完刷新前端 store
      const drinks = useDrinksStore()
      const entries = useEntriesStore()
      const settings = useSettingsStore()
      await Promise.all([drinks.load(), entries.loadRecent(), settings.load()])
    } finally {
      syncing.value = false
    }
  }

  return { user, checked, syncing, lastSyncAt, refreshMe, login, register, logout, sync }
})
