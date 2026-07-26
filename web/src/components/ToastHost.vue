<script setup lang="ts">
// 极简 Toast：由全局事件驱动，不依赖 UI 库
import { onMounted, onUnmounted, ref } from 'vue'

interface Toast {
  id: number
  text: string
  action?: { label: string; run: () => void }
}

const toasts = ref<Toast[]>([])
let seq = 0
let timers = new Map<number, number>()

function show(text: string, opts?: { action?: Toast['action']; duration?: number }) {
  const id = ++seq
  toasts.value.push({ id, text, action: opts?.action })
  const t = window.setTimeout(() => dismiss(id), opts?.duration ?? 3500)
  timers.set(id, t)
}

function dismiss(id: number) {
  toasts.value = toasts.value.filter((x) => x.id !== id)
  const t = timers.get(id)
  if (t) {
    clearTimeout(t)
    timers.delete(id)
  }
}

function onEvent(ev: Event) {
  const e = ev as CustomEvent<{ text: string; action?: Toast['action']; duration?: number }>
  show(e.detail.text, { action: e.detail.action, duration: e.detail.duration })
}

onMounted(() => window.addEventListener('app:toast', onEvent))
onUnmounted(() => window.removeEventListener('app:toast', onEvent))
</script>

<template>
  <div class="pointer-events-none fixed inset-x-0 bottom-24 z-40 flex flex-col items-center gap-2 px-4">
    <transition-group name="toast">
      <div
        v-for="t in toasts"
        :key="t.id"
        class="pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl bg-ink px-4 py-3 text-sm text-paper shadow-lg"
      >
        <span>{{ t.text }}</span>
        <button
          v-if="t.action"
          class="ml-2 font-semibold text-accent-soft hover:text-white"
          @click="
            () => {
              t.action?.run()
              dismiss(t.id)
            }
          "
        >
          {{ t.action.label }}
        </button>
      </div>
    </transition-group>
  </div>
</template>

<style scoped>
.toast-enter-active,
.toast-leave-active {
  transition: all 0.2s ease;
}
.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(6px);
}
</style>
