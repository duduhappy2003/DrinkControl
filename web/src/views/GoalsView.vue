<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronLeft } from 'lucide-vue-next'
import { useSettingsStore } from '@/stores/settings'
import { toast } from '@/utils/toast'
import type { Guideline } from '@/types'

const router = useRouter()
const settings = useSettingsStore()

const guideline = ref<Guideline>(settings.settings?.guideline ?? 'who')
const daily = ref<number | null>(settings.dailyLimit)
const weekly = ref<number | null>(settings.weeklyLimit)

const presets: Record<Exclude<Guideline, 'custom'>, { daily: number; weekly: number; label: string; note: string }> = {
  who: { daily: 2, weekly: 14, label: 'WHO 低风险', note: '每日 ≤ 2 单位（20g）· 每周 ≤ 14 单位' },
  cn: { daily: 2.5, weekly: 15, label: '中国居民膳食指南', note: '男性每日 ≤ 25g，女性 ≤ 15g（此处按男性）' },
  uk: { daily: 2, weekly: 14, label: '英国 NHS', note: '每周 ≤ 14 单位（英式 8g/单位）· 已换算为 10g 制' },
  us: { daily: 2, weekly: 14, label: '美国 CDC', note: '男性每日 ≤ 2 杯（14g/杯）· 已换算' },
}

watch(guideline, (g) => {
  if (g !== 'custom') {
    const p = presets[g]
    daily.value = p.daily
    weekly.value = p.weekly
  }
})

const currentNote = computed(() => (guideline.value === 'custom' ? '自定义' : presets[guideline.value].note))

async function save() {
  await settings.update({
    guideline: guideline.value,
    daily_limit_units: daily.value,
    weekly_limit_units: weekly.value,
  })
  toast('目标已更新')
  router.back()
}

async function disable() {
  await settings.update({
    daily_limit_units: null,
    weekly_limit_units: null,
    guideline: 'custom',
  })
  daily.value = null
  weekly.value = null
  toast('已关闭上限提示')
}
</script>

<template>
  <div class="space-y-5">
    <header class="flex items-center gap-2">
      <button class="btn-ghost !px-3 !py-2" @click="router.back()">
        <ChevronLeft :size="20" />
      </button>
      <h1 class="text-title">目标</h1>
    </header>

    <section class="card">
      <div class="mb-3 text-sm font-semibold text-ink-muted">遵循指南</div>
      <div class="grid grid-cols-2 gap-2">
        <button
          v-for="(p, key) in presets"
          :key="key"
          class="rounded-xl border-2 p-3 text-left text-sm"
          :class="
            guideline === key ? 'border-ink bg-ink text-paper' : 'border-neutral-200 bg-paper-soft text-ink-muted'
          "
          @click="guideline = key as Guideline"
        >
          <div class="font-semibold">{{ p.label }}</div>
        </button>
        <button
          class="rounded-xl border-2 p-3 text-left text-sm col-span-2"
          :class="
            guideline === 'custom'
              ? 'border-ink bg-ink text-paper'
              : 'border-neutral-200 bg-paper-soft text-ink-muted'
          "
          @click="guideline = 'custom'"
        >
          <div class="font-semibold">自定义</div>
        </button>
      </div>
      <div class="mt-3 text-xs text-ink-faint">{{ currentNote }}</div>
    </section>

    <section class="card space-y-3">
      <div>
        <label class="mb-2 block text-sm text-ink-muted">每日上限（酒精单位，留空关闭）</label>
        <input v-model.number="daily" type="number" min="0" step="0.5" class="input tabular" />
      </div>
      <div>
        <label class="mb-2 block text-sm text-ink-muted">每周上限（酒精单位，留空关闭）</label>
        <input v-model.number="weekly" type="number" min="0" step="0.5" class="input tabular" />
      </div>
    </section>

    <div class="space-y-2">
      <button class="btn-primary w-full" @click="save">保存</button>
      <button class="btn-ghost w-full !text-accent" @click="disable">关闭所有上限</button>
    </div>
  </div>
</template>
