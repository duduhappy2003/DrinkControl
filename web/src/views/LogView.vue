<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronLeft, Check } from 'lucide-vue-next'
import { useDrinksStore } from '@/stores/drinks'
import { useEntriesStore } from '@/stores/entries'
import { useSettingsStore } from '@/stores/settings'
import {
  categoryEmoji,
  categoryLabel,
  drinkToSnapshot,
  fmtUnits,
  fmtKcal,
  standardUnits,
  kcal as kcalFn,
} from '@/utils/alcohol'
import { dayjs } from '@/utils/time'
import { toast } from '@/utils/toast'
import type { Drink, DrinkCategory } from '@/types'

const router = useRouter()
const drinks = useDrinksStore()
const entries = useEntriesStore()
const settings = useSettingsStore()

const step = ref<'pick' | 'confirm'>('pick')
const category = ref<DrinkCategory | 'all'>('all')
const selected = ref<Drink | null>(null)

const volumeMl = ref(0)
const price = ref<number | null>(null)
const consumedAt = ref(dayjs().format('YYYY-MM-DDTHH:mm'))
const note = ref('')

const categories: { key: DrinkCategory | 'all'; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'beer', label: '啤酒' },
  { key: 'wine', label: '葡萄酒' },
  { key: 'spirit', label: '烈酒' },
  { key: 'cocktail', label: '鸡尾酒' },
  { key: 'sake', label: '清酒' },
  { key: 'other', label: '其他' },
]

const list = computed(() => {
  const src = drinks.drinks
  if (category.value === 'all') return src
  return src.filter((d) => d.category === category.value)
})

function pick(d: Drink) {
  selected.value = d
  volumeMl.value = d.default_volume_ml
  price.value = d.default_price
  step.value = 'confirm'
}

const previewUnits = computed(() =>
  selected.value ? standardUnits(volumeMl.value, selected.value.abv, settings.unitDefG) : 0,
)
const previewKcal = computed(() =>
  selected.value ? kcalFn(volumeMl.value, selected.value.kcal_per_100ml) : 0,
)

async function save() {
  if (!selected.value) return
  const d = selected.value
  await entries.add({
    user_id: null,
    drink_id: d.id,
    drink_snapshot: drinkToSnapshot(d),
    volume_ml: volumeMl.value,
    price: price.value,
    consumed_at: dayjs(consumedAt.value).valueOf(),
    note: note.value.trim() || null,
  })
  toast(`已记录 ${d.name}`)
  router.push('/')
}

function back() {
  if (step.value === 'confirm') {
    step.value = 'pick'
    selected.value = null
  } else {
    router.back()
  }
}

// 容量快捷值
const volumePresets = computed(() => {
  if (!selected.value) return []
  const base = selected.value.default_volume_ml
  const set = new Set([base, base * 2, 30, 45, 60, 150, 250, 330, 500])
  return Array.from(set).filter((v) => v > 0 && v <= 1000).sort((a, b) => a - b)
})
</script>

<template>
  <div class="space-y-5">
    <header class="flex items-center gap-2">
      <button class="btn-ghost !px-3 !py-2" @click="back">
        <ChevronLeft :size="20" />
      </button>
      <h1 class="text-title">
        {{ step === 'pick' ? '选一款饮品' : '确认记录' }}
      </h1>
    </header>

    <!-- 步骤 1：选饮品 -->
    <template v-if="step === 'pick'">
      <div class="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        <button
          v-for="c in categories"
          :key="c.key"
          class="whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition"
          :class="category === c.key ? 'bg-ink text-paper' : 'bg-paper-soft text-ink-muted'"
          @click="category = c.key"
        >
          {{ c.label }}
        </button>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <button
          v-for="d in list"
          :key="d.id"
          class="card flex flex-col items-start gap-1 !p-4 text-left active:scale-[0.98]"
          @click="pick(d)"
        >
          <span class="text-3xl">{{ d.icon ?? categoryEmoji(d.category) }}</span>
          <span class="mt-1 font-semibold">{{ d.name }}</span>
          <span class="text-xs text-ink-faint"
            >{{ (d.abv * 100).toFixed(1) }}% · {{ d.default_volume_ml }}ml</span
          >
        </button>
      </div>

      <button class="btn-ghost w-full" @click="router.push('/drinks/new')">
        新建自定义饮品
      </button>
    </template>

    <!-- 步骤 2：确认 -->
    <template v-else-if="selected">
      <div class="card">
        <div class="flex items-center gap-3">
          <span class="text-4xl">{{ selected.icon ?? categoryEmoji(selected.category) }}</span>
          <div>
            <div class="text-title">{{ selected.name }}</div>
            <div class="text-sm text-ink-faint">
              {{ categoryLabel(selected.category) }} · {{ (selected.abv * 100).toFixed(1) }}%
            </div>
          </div>
        </div>

        <div class="mt-6">
          <label class="mb-2 block text-sm text-ink-muted">容量 (ml)</label>
          <div class="flex gap-2">
            <input v-model.number="volumeMl" type="number" min="1" max="2000" class="input flex-1 tabular" />
          </div>
          <div class="mt-2 flex flex-wrap gap-2">
            <button
              v-for="v in volumePresets"
              :key="v"
              class="chip"
              :class="volumeMl === v ? 'chip-active' : ''"
              @click="volumeMl = v"
            >
              {{ v }}ml
            </button>
          </div>
        </div>

        <div class="mt-5">
          <label class="mb-2 block text-sm text-ink-muted">花费（元，可留空）</label>
          <input
            v-model.number="price"
            type="number"
            min="0"
            step="0.01"
            placeholder="不记花费就留空"
            class="input tabular"
          />
        </div>

        <div class="mt-5">
          <label class="mb-2 block text-sm text-ink-muted">时间</label>
          <input v-model="consumedAt" type="datetime-local" class="input tabular" />
        </div>

        <div class="mt-5">
          <label class="mb-2 block text-sm text-ink-muted">备注</label>
          <input v-model="note" type="text" placeholder="可选" class="input" maxlength="200" />
        </div>

        <!-- 实时预览 -->
        <div class="mt-6 flex justify-around border-t border-neutral-200 pt-4 text-center">
          <div>
            <div class="text-xs text-ink-faint">酒精单位</div>
            <div class="tabular text-2xl font-bold text-units">{{ fmtUnits(previewUnits) }}</div>
          </div>
          <div>
            <div class="text-xs text-ink-faint">热量 kcal</div>
            <div class="tabular text-2xl font-bold text-kcal">{{ fmtKcal(previewKcal) }}</div>
          </div>
        </div>
      </div>

      <button class="btn-primary w-full" :disabled="!volumeMl || volumeMl <= 0" @click="save">
        <Check :size="18" /> 保存记录
      </button>
    </template>
  </div>
</template>
