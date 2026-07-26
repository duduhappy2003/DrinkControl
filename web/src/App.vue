<script setup lang="ts">
import { onMounted } from 'vue'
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

onMounted(async () => {
  await settings.load()
  await drinks.load()
  await entries.loadRecent()
  // 后台探测登录状态；已登录则触发一次同步（不阻塞 UI）
  account.refreshMe().then(() => {
    if (account.user) account.sync().catch(() => {})
  })
})
</script>

<template>
  <div class="min-h-screen bg-paper">
    <main class="mx-auto max-w-md px-5 pb-28 pt-8">
      <router-view v-if="settings.loaded" v-slot="{ Component }">
        <transition name="page" mode="out-in">
          <component :is="Component" />
        </transition>
      </router-view>
      <div v-else class="grid place-items-center py-32 text-ink-faint">
        载入中…
      </div>
    </main>
    <BottomNav />
    <ToastHost />
  </div>
</template>

<style scoped>
.page-enter-active,
.page-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.page-enter-from {
  opacity: 0;
  transform: translateY(6px);
}
.page-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
