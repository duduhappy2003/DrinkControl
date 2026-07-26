// 触发一次防抖后的后台同步（登录用户）
// 目的：让用户的写操作稍后一并推送到服务器，不阻塞 UI，也不每次都发请求

import { useAccountStore } from '@/stores/account'

let timer: number | null = null
const DEBOUNCE_MS = 800

export function scheduleSync() {
  const account = useAccountStore()
  if (!account.user) return
  if (timer !== null) window.clearTimeout(timer)
  timer = window.setTimeout(() => {
    timer = null
    account.sync().catch((err) => {
      // 同步失败静默：下次操作会重试
      console.warn('[sync] background sync failed', err)
    })
  }, DEBOUNCE_MS)
}
