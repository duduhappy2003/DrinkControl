<script setup lang="ts">
// 进度环组件：显示 value / limit 的完成度
// 三段色彩状态：ok（<75%）/ warn（75-100%）/ over（>100%）
// 若 limit 为空 → 只显示数字，不带进度色

import { computed } from 'vue'
import { fmtUnits } from '@/utils/alcohol'

interface Props {
  value: number
  limit: number | null
  label: string
  size?: number
}
const props = withDefaults(defineProps<Props>(), { size: 92 })

const ratio = computed(() => {
  if (!props.limit || props.limit <= 0) return 0
  return props.value / props.limit
})

const displayRatio = computed(() => Math.min(1, ratio.value))

type State = 'none' | 'ok' | 'warn' | 'over'
const state = computed<State>(() => {
  if (!props.limit) return 'none'
  if (ratio.value >= 1) return 'over'
  if (ratio.value >= 0.75) return 'warn'
  return 'ok'
})

const colorMap: Record<State, string> = {
  none: '#a3a3a3',
  ok: '#059669', // emerald-600 · 安全
  warn: '#ea580c', // orange-600 · 接近上限
  over: '#e11d48', // rose-600 · 超限
}

const strokeWidth = 8
const r = computed(() => (props.size - strokeWidth) / 2)
const circumference = computed(() => 2 * Math.PI * r.value)
const dashOffset = computed(() => circumference.value * (1 - displayRatio.value))

// 超限时右上角额外画一个小警示点
const isOver = computed(() => state.value === 'over')
</script>

<template>
  <div class="flex flex-col items-center gap-1.5">
    <div class="relative">
      <svg :width="size" :height="size" :viewBox="`0 0 ${size} ${size}`">
        <!-- 轨道 -->
        <circle
          :cx="size / 2"
          :cy="size / 2"
          :r="r"
          fill="none"
          stroke="#f5f5f4"
          :stroke-width="strokeWidth"
        />
        <!-- 进度 -->
        <circle
          v-if="limit"
          :cx="size / 2"
          :cy="size / 2"
          :r="r"
          fill="none"
          :stroke="colorMap[state]"
          :stroke-width="strokeWidth"
          stroke-linecap="round"
          :stroke-dasharray="circumference"
          :stroke-dashoffset="dashOffset"
          :transform="`rotate(-90 ${size / 2} ${size / 2})`"
          style="transition: stroke-dashoffset 0.4s ease, stroke 0.3s ease;"
        />
        <!-- 超限时环外画一圈半透明红色，强调"溢出" -->
        <circle
          v-if="isOver"
          :cx="size / 2"
          :cy="size / 2"
          :r="r + strokeWidth / 2 + 3"
          fill="none"
          stroke="#e11d48"
          stroke-width="1.5"
          stroke-dasharray="2 3"
          opacity="0.5"
        />
      </svg>
      <div class="absolute inset-0 flex flex-col items-center justify-center">
        <div
          class="tabular text-lg font-bold leading-none"
          :style="{ color: colorMap[state] }"
        >
          {{ fmtUnits(value) }}
        </div>
        <div v-if="limit" class="mt-0.5 tabular text-[10px] leading-none text-ink-faint">
          / {{ fmtUnits(limit) }}
        </div>
      </div>
    </div>
    <div class="text-xs font-medium text-ink-muted">{{ label }}</div>
  </div>
</template>
