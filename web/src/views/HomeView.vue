<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Plus } from 'lucide-vue-next'
import { useSettingsStore } from '@/stores/settings'
import { useEntriesStore } from '@/stores/entries'
import { useDrinksStore } from '@/stores/drinks'
import { dayRange, weekRange, fmtRelative, dayjs } from '@/utils/time'
import { toEntryView, fmtUnits, fmtKcal, fmtMoney, categoryEmoji } from '@/utils/alcohol'
import type { Entry, EntryView } from '@/types'
import { drinkToSnapshot } from '@/utils/alcohol'
import { toast } from '@/utils/toast'
import ProgressRing from '@/components/ProgressRing.vue'

const router = useRouter()
const settings = useSettingsStore()
const entries = useEntriesStore()
const drinks = useDrinksStore()

const todayEntries = ref<Entry[]>([])
const weekEntries = ref<Entry[]>([])
const monthEntries = ref<Entry[]>([]) // 最近 30 天（滚动窗口）

async function refresh() {
  const now = Date.now()
  const [ds, de] = dayRange(now)
  const [ws, we] = weekRange(now, settings.weekStart)
  // 30 天滚动窗口：从 29 天前的日起点，到今天的日终点
  const m30Start = dayjs(now).subtract(29, 'day').startOf('day').valueOf()
  const m30End = dayjs(now).endOf('day').valueOf()
  ;[todayEntries.value, weekEntries.value, monthEntries.value] = await Promise.all([
    entries.loadRange(ds, de),
    entries.loadRange(ws, we),
    entries.loadRange(m30Start, m30End),
  ])
  await entries.loadRecent(10)
}

onMounted(refresh)

function sumView(list: Entry[]): { units: number; kcal: number; cost: number } {
  const u = settings.unitDefG
  return list.reduce(
    (acc, e) => {
      const v = toEntryView(e, u)
      acc.units += v.standard_units
      acc.kcal += v.kcal
      acc.cost += e.price ?? 0
      return acc
    },
    { units: 0, kcal: 0, cost: 0 },
  )
}

const todaySum = computed(() => sumView(todayEntries.value))
const weekSum = computed(() => sumView(weekEntries.value))
const monthSum = computed(() => sumView(monthEntries.value))

// 30 天上限：从周上限按比例推导（30/7），保持"少设置项"的定位
const monthLimit = computed<number | null>(() => {
  const w = settings.weeklyLimit
  return w ? (w * 30) / 7 : null
})

// 三环进度数据（用于统一渲染）
const rings = computed(() => [
  { label: '今天', value: todaySum.value.units, limit: settings.dailyLimit },
  { label: '本周', value: weekSum.value.units, limit: settings.weeklyLimit },
  { label: '30 天', value: monthSum.value.units, limit: monthLimit.value },
])

// 是否有任一个环超限（用于顶部整体的克制型提示条 —— 陈述不评判）
const overCount = computed(() => rings.value.filter((r) => r.limit && r.value > r.limit).length)
const warnCount = computed(
  () => rings.value.filter((r) => r.limit && r.value >= r.limit * 0.75 && r.value <= r.limit).length,
)

// 最近使用饮品（去重，按最新一次使用时间排序）
const favoriteDrinks = computed(() => {
  const seen = new Set<string>()
  const out: { id: string; name: string; icon: string; category: string }[] = []
  for (const e of entries.recent) {
    if (seen.has(e.drink_id)) continue
    seen.add(e.drink_id)
    const d = drinks.byId(e.drink_id)
    if (d) out.push({ id: d.id, name: d.name, icon: d.icon ?? categoryEmoji(d.category), category: d.category })
    if (out.length >= 4) break
  }
  return out
})

// 无酒精连续天数
// 定义：距离最近一次饮酒到今天，中间有多少个"完整未饮酒的自然日"
// 从未有过任何记录 → null（不显示，避免"新用户秒变 30 天"的错觉）
// 今天有饮酒 → 0
const dryStreak = computed<number | null>(() => {
  if (entries.lastAt === null) return null
  if (todayEntries.value.length > 0) return 0
  const lastDay = dayjs(entries.lastAt).startOf('day')
  const today = dayjs().startOf('day')
  return today.diff(lastDay, 'day')
})

async function quickLog(drinkId: string) {
  const d = drinks.byId(drinkId)
  if (!d) return
  await entries.add({
    user_id: null,
    drink_id: d.id,
    drink_snapshot: drinkToSnapshot(d),
    volume_ml: d.default_volume_ml,
    price: d.default_price,
    consumed_at: Date.now(),
    note: null,
  })
  toast(`记了一杯 ${d.name}`, {
    action: {
      label: '撤销',
      run: async () => {
        const latest = entries.recent[0]
        if (latest) await entries.remove(latest.id)
        await refresh()
      },
    },
  })
  await refresh()
}

function goLog() {
  router.push('/log')
}

const recentView = computed<EntryView[]>(() =>
  entries.recent.slice(0, 8).map((e) => toEntryView(e, settings.unitDefG)),
)

const cur = computed(() => settings.currency)
</script>

<template>
  <div class="space-y-6">
    <!-- 顶部：日期 + 干杯统计 -->
    <header class="flex items-end justify-between">
      <div>
        <div class="text-sm text-ink-faint">今天</div>
        <div class="text-title">{{ dayjs().format('MM 月 DD 日') }}</div>
      </div>
      <div v-if="dryStreak !== null && dryStreak > 0" class="text-right">
        <div class="text-sm text-ink-faint">无酒精</div>
        <div class="text-2xl font-bold tabular">{{ dryStreak }}<span class="ml-1 text-base font-normal text-ink-muted">天</span></div>
      </div>
    </header>

    <!-- 今日三大数字 -->
    <section class="card">
      <div class="grid grid-cols-3 gap-4">
        <div>
          <div class="text-xs text-ink-faint">酒精单位</div>
          <div class="text-hero tabular text-units">{{ fmtUnits(todaySum.units) }}</div>
        </div>
        <div>
          <div class="text-xs text-ink-faint">热量</div>
          <div class="text-hero tabular text-kcal">{{ fmtKcal(todaySum.kcal) }}</div>
          <div class="text-xs text-ink-faint">kcal</div>
        </div>
        <div>
          <div class="text-xs text-ink-faint">花费</div>
          <div class="text-hero tabular text-cost">{{ fmtMoney(todaySum.cost, cur) }}</div>
        </div>
      </div>
    </section>

    <!-- 摄入量三环：今天 / 本周 / 30 天 -->
    <section v-if="settings.dailyLimit || settings.weeklyLimit" class="card">
      <div class="mb-4 flex items-baseline justify-between">
        <h2 class="text-sm font-semibold text-ink-muted">摄入量</h2>
        <button
          class="text-xs text-ink-faint hover:text-ink-muted"
          @click="router.push('/goals')"
        >
          调整目标 →
        </button>
      </div>
      <div class="flex justify-around">
        <ProgressRing
          v-for="r in rings"
          :key="r.label"
          :value="r.value"
          :limit="r.limit"
          :label="r.label"
        />
      </div>

      <!-- 克制型提示：陈述事实，不评判、不施压 -->
      <div
        v-if="overCount > 0"
        class="mt-4 flex items-start gap-2 rounded-2xl bg-accent-soft/40 px-3 py-2.5 text-sm text-accent"
      >
        <span class="mt-0.5 text-base leading-none">●</span>
        <span>
          {{
            overCount === 3
              ? '三个时间窗口都已超过参考上限。'
              : overCount === 1
              ? '有一个时间窗口已超过参考上限。'
              : `有 ${overCount} 个时间窗口已超过参考上限。`
          }}
        </span>
      </div>
      <div
        v-else-if="warnCount > 0"
        class="mt-4 flex items-start gap-2 rounded-2xl bg-paper-soft px-3 py-2.5 text-sm text-ink-muted"
      >
        <span class="mt-0.5 text-base leading-none text-kcal">●</span>
        <span>接近参考上限。</span>
      </div>
    </section>

    <!-- 快速记录 -->
    <section>
      <div class="mb-3 flex items-center justify-between px-1">
        <h2 class="text-sm font-semibold text-ink-muted">再来一杯</h2>
        <button class="text-xs text-ink-faint" @click="goLog">全部饮品 →</button>
      </div>
      <div v-if="favoriteDrinks.length" class="grid grid-cols-2 gap-3">
        <button
          v-for="d in favoriteDrinks"
          :key="d.id"
          class="card flex items-center gap-3 !p-4 active:scale-[0.98]"
          @click="quickLog(d.id)"
        >
          <span class="text-3xl">{{ d.icon }}</span>
          <span class="flex-1 truncate text-left font-semibold">{{ d.name }}</span>
        </button>
      </div>
      <button
        v-else
        class="card flex w-full items-center justify-center gap-2 !p-6 text-ink-muted"
        @click="goLog"
      >
        <Plus :size="20" /> 记录第一杯
      </button>
    </section>

    <!-- 最近记录 -->
    <section v-if="recentView.length">
      <h2 class="mb-3 px-1 text-sm font-semibold text-ink-muted">最近记录</h2>
      <div class="space-y-2">
        <button
          v-for="e in recentView"
          :key="e.id"
          class="card flex items-center gap-3 !p-3 text-left active:scale-[0.98]"
          @click="router.push(`/entries/${e.id}/edit`)"
        >
          <span class="text-2xl">{{ categoryEmoji(e.drink_snapshot.category) }}</span>
          <div class="flex-1 min-w-0">
            <div class="truncate font-semibold">{{ e.drink_snapshot.name }}</div>
            <div class="text-xs text-ink-faint">
              {{ e.volume_ml }}ml · {{ fmtRelative(e.consumed_at) }}
            </div>
          </div>
          <div class="text-right">
            <div class="tabular text-sm font-bold">{{ fmtUnits(e.standard_units) }}</div>
            <div class="text-[10px] text-ink-faint">单位</div>
          </div>
        </button>
      </div>
    </section>

    <!-- 悬浮加号按钮 -->
    <button
      class="fixed bottom-20 right-6 z-20 grid h-14 w-14 place-items-center rounded-full bg-ink text-paper shadow-lg active:scale-95"
      @click="goLog"
      aria-label="记录一杯"
    >
      <Plus :size="26" :stroke-width="2.5" />
    </button>
  </div>
</template>
