<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Home, BarChart3, Calendar, Settings } from 'lucide-vue-next'

const route = useRoute()
const router = useRouter()

const items = [
  { name: 'home', label: '首页', icon: Home, path: '/' },
  { name: 'stats', label: '统计', icon: BarChart3, path: '/stats' },
  { name: 'calendar', label: '日历', icon: Calendar, path: '/calendar' },
  { name: 'settings', label: '设置', icon: Settings, path: '/settings' },
]

const active = computed(() => route.name?.toString() ?? 'home')

function go(path: string) {
  router.push(path)
}
</script>

<template>
  <nav
    class="fixed bottom-0 left-0 right-0 z-30 border-t border-neutral-200 bg-paper-card/90 backdrop-blur-md"
  >
    <div class="mx-auto flex max-w-md items-center justify-around px-2 pb-[calc(env(safe-area-inset-bottom,0)+8px)] pt-2">
      <button
        v-for="item in items"
        :key="item.name"
        class="flex flex-1 flex-col items-center gap-1 py-1.5 text-xs transition"
        :class="active === item.name ? 'text-ink' : 'text-ink-faint'"
        @click="go(item.path)"
      >
        <component :is="item.icon" :size="22" :stroke-width="active === item.name ? 2.4 : 2" />
        <span class="font-medium">{{ item.label }}</span>
      </button>
    </div>
  </nav>
</template>
