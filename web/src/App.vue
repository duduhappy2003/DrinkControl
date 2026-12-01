<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { useSettingsStore } from '@/stores/settings'
import { useDrinksStore } from '@/stores/drinks'
import { useEntriesStore } from '@/stores/entries'
import { useAccountStore } from '@/stores/account'
import BottomNav from '@/components/BottomNav.vue'
import ToastHost from '@/components/ToastHost.vue'

const settings = useSettingsStore()
const drinks = useDrinksStore()
const entries = useEntriesStore()
const account = useAccountStore()

async function checkAndSync() {
  await account.refreshMe()
  if (account.user) await account.sync().catch(() => {})
}

function onVisible() {
  // 从后台切回前台：网络可能已恢复，重新校验登录态并同步
  if (document.visibilityState === 'visible') void checkAndSync()
}

onMounted(async () => {
  await settings.load()
  await drinks.load()
  await entries.loadRecent()
  // 后台探测登录状态；已登录则触发一次同步（不阻塞 UI）
  void checkAndSync()
  document.addEventListener('visibilitychange', onVisible)
})

onUnmounted(() => {
  document.removeEventListener('visibilitychange', onVisible)
})
</script>

<template>
  <div class="min-h-screen bg-paper">
    <main class="mx-auto max-w-md px-5 pb-28 pt-8">
      <!-- 不使用 mode="out-in" 动画：安卓 WebView/PWA 上返回时若动画被中断
           会导致新页面挂载不上，表现为底部 tab 点击无反应。直接切换更稳。 -->
      <router-view v-if="settings.loaded" />
      <div v-else class="grid place-items-center py-32 text-ink-faint">
        载入中…
      </div>
    </main>
    <BottomNav />
    <ToastHost />
  </div>
</template>
