<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import VChart from 'vue-echarts'
import { use } from 'echarts/core'
import { CanvasRenderer } from 'echarts/renderers'
import { BarChart, PieChart } from 'echarts/charts'
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
} from 'echarts/components'
import { useSettingsStore } from '@/stores/settings'
import { useEntriesStore } from '@/stores/entries'
import {
  dayjs,
  dayRange,
  weekRange,
  monthRange,
  yearRange,
} from '@/utils/time'
import { toEntryView, categoryLabel, fmtUnits, fmtKcal, fmtMoney } from '@/utils/alcohol'
import type { Entry, MetricKey, TimeGrain } from '@/types'

use([CanvasRenderer, BarChart, PieChart, GridComponent, TooltipComponent, LegendComponent, TitleComponent])

const settings = useSettingsStore()
const entries = useEntriesStore()

const grain = ref<TimeGrain>('week')
const metric = ref<MetricKey>('units')
const anchor = ref(Date.now()) // 当前所在的时间点（用于翻页）

const grainOptions: { key: TimeGrain; label: string }[] = [
  { key: 'day', label: '日' },
  { key: 'week', label: '周' },
  { key: 'month', label: '月' },
  { key: 'year', label: '年' },
]

const metricOptions: { key: MetricKey; label: string; color: string }[] = [
  { key: 'units', label: '酒精单位', color: '#dc2626' },
  { key: 'kcal', label: '热量', color: '#ea580c' },
  { key: 'cost', label: '花费', color: '#0891b2' },
]

// 当前范围
function currentRange(): [number, number] {
  switch (grain.value) {
    case 'day':
      return dayRange(anchor.value)
    case 'week':
      return weekRange(anchor.value, settings.weekStart)
    case 'month':
      return monthRange(anchor.value)
    case 'year':
      return yearRange(anchor.value)
  }
}

const rangeLabel = computed(() => {
  const [s, e] = currentRange()
  switch (grain.value) {
    case 'day':
      return dayjs(s).format('YYYY 年 MM 月 DD 日')
    case 'week':
      return `${dayjs(s).format('MM-DD')} ~ ${dayjs(e).format('MM-DD')}`
    case 'month':
      return dayjs(s).format('YYYY 年 MM 月')
    case 'year':
      return dayjs(s).format('YYYY 年')
  }
})

function shift(dir: -1 | 1) {
  const map: Record<TimeGrain, 'day' | 'week' | 'month' | 'year'> = {
    day: 'day',
    week: 'week',
    month: 'month',
    year: 'year',
  }
  anchor.value = dayjs(anchor.value).add(dir, map[grain.value]).valueOf()
}

const rangeEntries = ref<Entry[]>([])
async function load() {
  const [s, e] = currentRange()
  rangeEntries.value = await entries.loadRange(s, e)
}
onMounted(load)
watch([grain, anchor, () => settings.weekStart], load)

function metricValue(e: Entry): number {
  const v = toEntryView(e, settings.unitDefG)
  if (metric.value === 'units') return v.standard_units
  if (metric.value === 'kcal') return v.kcal
  return e.price ?? 0
}

function fmtMetric(n: number): string {
  if (metric.value === 'units') return fmtUnits(n)
  if (metric.value === 'kcal') return fmtKcal(n)
  return fmtMoney(n, settings.currency)
}

const totalMetric = computed(() =>
  rangeEntries.value.reduce((acc, e) => acc + metricValue(e), 0),
)

// 主图：按 bucket 汇总
const barOption = computed(() => {
  const [rs] = currentRange()
  const bucketsMap = new Map<string, number>()
  let labels: string[] = []
  if (grain.value === 'day') {
    labels = Array.from({ length: 24 }, (_, i) => `${i}:00`)
    labels.forEach((l) => bucketsMap.set(l, 0))
    for (const e of rangeEntries.value) {
      const h = dayjs(e.consumed_at).hour()
      const key = `${h}:00`
      bucketsMap.set(key, (bucketsMap.get(key) ?? 0) + metricValue(e))
    }
  } else if (grain.value === 'week') {
    labels = Array.from({ length: 7 }, (_, i) => dayjs(rs).add(i, 'day').format('MM-DD'))
    labels.forEach((l) => bucketsMap.set(l, 0))
    for (const e of rangeEntries.value) {
      const key = dayjs(e.consumed_at).format('MM-DD')
      if (bucketsMap.has(key)) bucketsMap.set(key, (bucketsMap.get(key) ?? 0) + metricValue(e))
    }
  } else if (grain.value === 'month') {
    const days = dayjs(rs).daysInMonth()
    labels = Array.from({ length: days }, (_, i) => `${i + 1}`)
    labels.forEach((l) => bucketsMap.set(l, 0))
    for (const e of rangeEntries.value) {
      const key = `${dayjs(e.consumed_at).date()}`
      bucketsMap.set(key, (bucketsMap.get(key) ?? 0) + metricValue(e))
    }
  } else {
    labels = Array.from({ length: 12 }, (_, i) => `${i + 1}月`)
    labels.forEach((l) => bucketsMap.set(l, 0))
    for (const e of rangeEntries.value) {
      const key = `${dayjs(e.consumed_at).month() + 1}月`
      bucketsMap.set(key, (bucketsMap.get(key) ?? 0) + metricValue(e))
    }
  }

  const color = metricOptions.find((m) => m.key === metric.value)?.color ?? '#000'
  return {
    grid: { left: 30, right: 8, top: 10, bottom: 24 },
    tooltip: {
      trigger: 'axis',
      formatter: (params: any[]) => `${params[0].name}: ${fmtMetric(params[0].value as number)}`,
    },
    xAxis: {
      type: 'category',
      data: labels,
      axisLine: { lineStyle: { color: '#e5e5e5' } },
      axisLabel: { color: '#737373', fontSize: 10, interval: 'auto' },
    },
    yAxis: {
      type: 'value',
      axisLine: { show: false },
      axisTick: { show: false },
      splitLine: { lineStyle: { color: '#f5f5f4' } },
      axisLabel: { color: '#737373', fontSize: 10 },
    },
    series: [
      {
        type: 'bar',
        data: labels.map((l) => bucketsMap.get(l) ?? 0),
        itemStyle: { color, borderRadius: [6, 6, 0, 0] },
        barMaxWidth: 24,
      },
    ],
  }
})

// 副图 1：分类饼图
const pieOption = computed(() => {
  const map = new Map<string, number>()
  for (const e of rangeEntries.value) {
    const cat = e.drink_snapshot.category
    map.set(cat, (map.get(cat) ?? 0) + metricValue(e))
  }
  const data = Array.from(map, ([name, value]) => ({ name: categoryLabel(name), value }))
  return {
    tooltip: { trigger: 'item', formatter: (p: any) => `${p.name}: ${fmtMetric(p.value)}` },
    legend: { orient: 'horizontal', bottom: 0, textStyle: { color: '#525252', fontSize: 11 } },
    series: [
      {
        type: 'pie',
        radius: ['52%', '78%'],
        center: ['50%', '42%'],
        data,
        label: { show: false },
        itemStyle: { borderColor: '#ffffff', borderWidth: 2 },
      },
    ],
    color: ['#dc2626', '#ea580c', '#0891b2', '#7c3aed', '#65a30d', '#525252'],
  }
})

// 副图 2：Top 5 饮品
const topDrinks = computed(() => {
  const map = new Map<string, { name: string; value: number }>()
  for (const e of rangeEntries.value) {
    const k = e.drink_snapshot.name
    const cur = map.get(k) ?? { name: k, value: 0 }
    cur.value += metricValue(e)
    map.set(k, cur)
  }
  return Array.from(map.values())
    .sort((a, b) => b.value - a.value)
    .slice(0, 5)
})
</script>

<template>
  <div class="space-y-5">
    <h1 class="text-title">统计</h1>

    <!-- 时间粒度 -->
    <div class="flex gap-2">
      <button
        v-for="g in grainOptions"
        :key="g.key"
        class="flex-1 rounded-full py-1.5 text-sm font-medium transition"
        :class="grain === g.key ? 'bg-ink text-paper' : 'bg-paper-soft text-ink-muted'"
        @click="grain = g.key"
      >
        {{ g.label }}
      </button>
    </div>

    <!-- 时间导航 -->
    <div class="flex items-center justify-between px-1 text-sm">
      <button class="text-ink-faint" @click="shift(-1)">← 上一{{ grain === 'day' ? '天' : grain === 'week' ? '周' : grain === 'month' ? '月' : '年' }}</button>
      <span class="font-semibold">{{ rangeLabel }}</span>
      <button class="text-ink-faint" @click="shift(1)">下一{{ grain === 'day' ? '天' : grain === 'week' ? '周' : grain === 'month' ? '月' : '年' }} →</button>
    </div>

    <!-- 指标切换 -->
    <div class="flex gap-2">
      <button
        v-for="m in metricOptions"
        :key="m.key"
        class="flex-1 rounded-full py-1.5 text-sm font-medium transition"
        :class="metric === m.key ? 'bg-ink text-paper' : 'bg-paper-soft text-ink-muted'"
        @click="metric = m.key"
      >
        {{ m.label }}
      </button>
    </div>

    <!-- 总计 -->
    <section class="card">
      <div class="text-xs text-ink-faint">此期间合计</div>
      <div class="text-display tabular" :style="{ color: metricOptions.find((m) => m.key === metric)?.color }">
        {{ fmtMetric(totalMetric) }}
      </div>
    </section>

    <!-- 主图 -->
    <section class="card">
      <div class="mb-2 text-sm font-semibold text-ink-muted">趋势</div>
      <VChart :option="barOption" :style="{ height: '220px' }" autoresize />
    </section>

    <!-- 副图 1 -->
    <section v-if="rangeEntries.length" class="card">
      <div class="mb-2 text-sm font-semibold text-ink-muted">饮品构成</div>
      <VChart :option="pieOption" :style="{ height: '220px' }" autoresize />
    </section>

    <!-- 副图 2 -->
    <section v-if="topDrinks.length" class="card">
      <div class="mb-3 text-sm font-semibold text-ink-muted">最常喝</div>
      <div class="space-y-2">
        <div v-for="d in topDrinks" :key="d.name" class="flex items-center gap-3">
          <span class="w-8 text-sm text-ink-faint">#{{ topDrinks.indexOf(d) + 1 }}</span>
          <span class="flex-1 truncate font-medium">{{ d.name }}</span>
          <span class="tabular text-sm text-ink-muted">{{ fmtMetric(d.value) }}</span>
        </div>
      </div>
    </section>

    <div v-if="!rangeEntries.length" class="card text-center text-ink-faint">
      这段时间没有记录
    </div>
  </div>
</template>
