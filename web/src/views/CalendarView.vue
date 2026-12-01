<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'
import { useEntriesStore } from '@/stores/entries'
import { useSettingsStore } from '@/stores/settings'
import { dayjs, monthRange, dayRange } from '@/utils/time'
import { toEntryView, fmtUnits, categoryEmoji } from '@/utils/alcohol'
import type { Entry } from '@/types'

const entries = useEntriesStore()
const settings = useSettingsStore()
const router = useRouter()

const anchor = ref(Date.now())
const monthEntries = ref<Entry[]>([])
const selectedDay = ref<number | null>(null)

async function load() {
  const [s, e] = monthRange(anchor.value)
  monthEntries.value = await entries.loadRange(s, e)
}
onMounted(load)
watch(anchor, load)

const monthLabel = computed(() => dayjs(anchor.value).format('YYYY 年 MM 月'))

// 按日期分桶
const perDay = computed<Map<string, number>>(() => {
  const m = new Map<string, number>()
  const u = settings.unitDefG
  for (const e of monthEntries.value) {
    const k = dayjs(e.consumed_at).format('YYYY-MM-DD')
    const v = toEntryView(e, u)
    m.set(k, (m.get(k) ?? 0) + v.standard_units)
  }
  return m
})

const maxUnits = computed(() => {
  let max = 0
  perDay.value.forEach((v) => {
    if (v > max) max = v
  })
  return max
})

interface Cell {
  ts: number
  day: number
  key: string
  inMonth: boolean
  units: number
}

// 日历网格：始终 42 格（6 周），以周一开始
const grid = computed<Cell[]>(() => {
  const first = dayjs(anchor.value).startOf('month')
  const weekStart = settings.weekStart // 0=Sun, 1=Mon
  const firstDow = first.day()
  const offset = (firstDow - weekStart + 7) % 7
  const gridStart = first.subtract(offset, 'day')
  const cells: Cell[] = []
  for (let i = 0; i < 42; i++) {
    const d = gridStart.add(i, 'day')
    const key = d.format('YYYY-MM-DD')
    cells.push({
      ts: d.valueOf(),
      day: d.date(),
      key,
      inMonth: d.month() === first.month(),
      units: perDay.value.get(key) ?? 0,
    })
  }
  return cells
})

const weekHeaders = computed(() => {
  const arr = ['日', '一', '二', '三', '四', '五', '六']
  return settings.weekStart === 1 ? [...arr.slice(1), arr[0]] : arr
})

function shift(dir: -1 | 1) {
  anchor.value = dayjs(anchor.value).add(dir, 'month').valueOf()
  selectedDay.value = null
}

function colorFor(units: number): string {
  if (units === 0) return 'bg-paper-soft'
  const ratio = maxUnits.value > 0 ? units / maxUnits.value : 0
  if (ratio < 0.25) return 'bg-rose-100'
  if (ratio < 0.5) return 'bg-rose-200'
  if (ratio < 0.75) return 'bg-rose-300'
  if (ratio < 1) return 'bg-rose-400'
  return 'bg-rose-500'
}

// 无酒精天数
const dryDaysInMonth = computed(() => {
  const daysInMonth = dayjs(anchor.value).daysInMonth()
  const today = dayjs()
  const monthStart = dayjs(anchor.value).startOf('month')
  const endDate = today.isBefore(monthStart.endOf('month'))
    ? today.date()
    : daysInMonth
  let dry = 0
  for (let i = 1; i <= endDate; i++) {
    const k = monthStart.date(i).format('YYYY-MM-DD')
    if (!perDay.value.has(k) || perDay.value.get(k) === 0) dry++
  }
  return dry
})

const selectedEntries = computed<Entry[]>(() => {
  if (!selectedDay.value) return []
  const [s, e] = dayRange(selectedDay.value)
  return monthEntries.value.filter((x) => x.consumed_at >= s && x.consumed_at <= e && !x.deleted_at)
})

function selectCell(c: Cell) {
  if (!c.inMonth) return
  selectedDay.value = c.ts
}
</script>

<template>
  <div class="space-y-5">
    <h1 class="text-title">日历</h1>

    <!-- 月份切换 -->
    <div class="flex items-center justify-between">
      <button class="btn-ghost !px-3 !py-2" @click="shift(-1)">
        <ChevronLeft :size="20" />
      </button>
      <div class="text-lg font-semibold">{{ monthLabel }}</div>
      <button class="btn-ghost !px-3 !py-2" @click="shift(1)">
        <ChevronRight :size="20" />
      </button>
    </div>

    <!-- 摘要 -->
    <section class="card flex justify-around text-center">
      <div>
        <div class="text-xs text-ink-faint">本月无酒精</div>
        <div class="text-3xl font-bold tabular">{{ dryDaysInMonth }} <span class="text-base font-normal text-ink-muted">天</span></div>
      </div>
      <div>
        <div class="text-xs text-ink-faint">本月记录</div>
        <div class="text-3xl font-bold tabular">{{ monthEntries.length }}</div>
      </div>
    </section>

    <!-- 日历 -->
    <section class="card">
      <div class="mb-2 grid grid-cols-7 gap-1 text-center text-xs text-ink-faint">
        <div v-for="w in weekHeaders" :key="w">{{ w }}</div>
      </div>
      <div class="grid grid-cols-7 gap-1">
        <button
          v-for="c in grid"
          :key="c.key"
          class="relative aspect-square rounded-lg text-xs font-medium transition"
          :class="[
            c.inMonth ? 'text-ink' : 'text-ink-faint/50',
            colorFor(c.units),
            selectedDay && dayjs(selectedDay).isSame(c.ts, 'day') ? 'ring-2 ring-ink' : '',
          ]"
          @click="selectCell(c)"
        >
          <span class="absolute left-1 top-1 tabular">{{ c.day }}</span>
        </button>
      </div>
    </section>

    <!-- 选中日详情 -->
    <section v-if="selectedDay && selectedEntries.length" class="card">
      <div class="mb-2 text-sm font-semibold text-ink-muted">
        {{ dayjs(selectedDay).format('MM 月 DD 日') }} · {{ selectedEntries.length }} 条
      </div>
      <div class="space-y-2">
        <button
          v-for="e in selectedEntries"
          :key="e.id"
          class="flex w-full items-center gap-3 rounded-xl bg-paper-soft px-3 py-2 text-left active:scale-[0.98]"
          @click="router.push(`/entries/${e.id}/edit`)"
        >
          <span class="text-xl">{{ categoryEmoji(e.drink_snapshot.category) }}</span>
          <div class="flex-1 truncate">
            <div class="truncate text-sm font-semibold">{{ e.drink_snapshot.name }}</div>
            <div class="text-xs text-ink-faint">
              {{ dayjs(e.consumed_at).format('HH:mm') }} · {{ e.volume_ml }}ml
            </div>
          </div>
          <div class="tabular text-sm font-bold">
            {{ fmtUnits(toEntryView(e, settings.unitDefG).standard_units) }}
          </div>
        </button>
      </div>
    </section>
    <section v-else-if="selectedDay" class="card text-center text-sm text-ink-faint">
      这天没有记录
    </section>
  </div>
</template>
