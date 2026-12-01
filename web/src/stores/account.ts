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
const USER_CACHE_KEY = 'drinkcontrol:user_cache'

function readCachedUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_CACHE_KEY)
    if (!raw) return null
    const u = JSON.parse(raw) as AuthUser
    return u && u.id && u.email ? u : null
  } catch {
    return null
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

export const useAccountStore = defineStore('account', () => {
  // 启动时先用本地缓存填充：PWA 冷启动时网络可能还没就绪，
  // 界面先显示"已登录"，后台校验失败再纠正，避免闪一下"未登录"
  const cached = readCachedUser()
  const user = ref<AuthUser | null>(cached)
  const checked = ref(false) // 是否已经完成 /me 校验
  const syncing = ref(false)
  const lastSyncAt = ref<number>(Number(localStorage.getItem(LAST_SYNC_KEY) ?? 0))

  /**
   * 校验登录态。
   * 关键修复：只有明确的 401 才是真"未登录"；
   * 网络错误/5xx/D1 冷读超时一律当作临时故障重试，不清空登录态。
   * 这样 PWA 重启瞬间的网络抖动不会再让账号"掉了"。
   */
  async function refreshMe() {
    const MAX_ATTEMPTS = 3
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      try {
        const r = await authApi.me()
        user.value = r.user
        localStorage.setItem(USER_CACHE_KEY, JSON.stringify(r.user))
        checked.value = true
        return
      } catch (e) {
        const err = e as { status?: number; code?: string }

        // 明确的未登录：清掉登录态和缓存
        if (err?.status === 401) {
          user.value = null
          localStorage.removeItem(USER_CACHE_KEY)
          checked.value = true
          return
        }

        // 其他错误（网络抖动作 -1/undefined、5xx、超时）：
        // 保留本地缓存的 user，退避后重试
        if (attempt < MAX_ATTEMPTS) {
          await sleep(attempt * 400) // 400ms / 800ms 递增退避
          continue
        }

        // 重试耗尽仍失败：保留缓存登录态（可能是临时网络故障），
        // 不擅自登出；下次启动或前台恢复时会再校验
        checked.value = true
      }
    }
  }

  function applyUser(u: AuthUser) {
    user.value = u
    localStorage.setItem(USER_CACHE_KEY, JSON.stringify(u))
  }

  async function login(email: string, password: string) {
    const r = await authApi.login(email, password)
    applyUser(r.user)
    await uploadLocalOrphans()
    await sync()
  }

  async function register(email: string, password: string, invite: string) {
    const r = await authApi.register(email, password, invite)
    applyUser(r.user)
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
    localStorage.removeItem(USER_CACHE_KEY)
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
