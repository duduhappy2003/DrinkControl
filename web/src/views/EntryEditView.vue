<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { ChevronLeft, Trash2 } from 'lucide-vue-next'
import dayjs from 'dayjs'
import { db } from '@/db'
import { useEntriesStore } from '@/stores/entries'
import { useDrinksStore } from '@/stores/drinks'
import { useSettingsStore } from '@/stores/settings'
import { drinkToSnapshot, fmtUnits } from '@/utils/alcohol'
import { toast } from '@/utils/toast'
import type { Entry, Drink } from '@/types'

const router = useRouter()
const route = useRoute()
const entries = useEntriesStore()
const drinksStore = useDrinksStore()
const settings = useSettingsStore()

const entry = ref<Entry | null>(null)
const loading = ref(true)

// 表单字段
const consumedAtLocal = ref('') // datetime-local 值
const drinkId = ref('')
const volumeMl = ref(0)
const price = ref<number | null>(null)
const note = ref('')

// 删除二段确认
const confirmDelete = ref(false)
let confirmTimer: ReturnType<typeof setTimeout> | null = null

onMounted(async () => {
  await Promise.all([drinksStore.load(), entries.loadRecent()])
  const id = route.params.id as string
  const e = await db.entries.get(id)
  if (!e || e.deleted_at) {
    toast('记录不存在或已删除')
    router.replace('/')
    return
  }
  entry.value = e
  consumedAtLocal.value = dayjs(e.consumed_at).format('YYYY-MM-DDTHH:mm')
  drinkId.value = e.drink_id
  volumeMl.value = e.volume_ml
  price.value = e.price
  note.value = e.note ?? ''
  loading.value = false
})

const selectedDrink = computed<Drink | undefined>(() => drinksStore.byId(drinkId.value))

// 容量预设：当前饮品默认容量 + 常见规格
const volumePresets = computed<number[]>(() => {
  const set = new Set<number>()
  if (selectedDrink.value) set.add(selectedDrink.value.default_volume_ml)
  set.add(330)
  set.add(500)
  if (volumeMl.value > 0) set.add(volumeMl.value)
  return Array.from(set).filter((v) => v > 0 && v <= 1000).sort((a, b) => a - b)
})

// 编辑后的实时单位数预览
const previewUnits = computed(() => {
  const d = selectedDrink.value
  if (!d || !volumeMl.value) return 0
  const snap = drinkToSnapshot(d)
  return (volumeMl.value * snap.abv * 0.789) / settings.unitDefG
})

function pickDrink(id: string) {
  drinkId.value = id
  const d = drinksStore.byId(id)
  // 换饮品后容量跟随新饮品的默认值
  if (d && !volumePresets.value.includes(volumeMl.value)) {
    volumeMl.value = d.default_volume_ml
  }
}

async function save() {
  const e = entry.value
  const d = selectedDrink.value
  if (!e || !d || !volumeMl.value || volumeMl.value <= 0) return
  const ts = dayjs(consumedAtLocal.value).valueOf()
  if (!Number.isFinite(ts)) {
    toast('时间格式不对')
    return
  }
  await entries.update(e.id, {
    drink_id: d.id,
    drink_snapshot: drinkToSnapshot(d),
    volume_ml: volumeMl.value,
    price: price.value && price.value > 0 ? price.value : null,
    consumed_at: ts,
    note: note.value.trim() || null,
  })
  toast('已保存')
  router.back()
}

async function doDelete() {
  const e = entry.value
  if (!e) return
  await entries.remove(e.id)
  router.replace('/')
  toast('已删除', {
    duration: 5000,
    action: {
      label: '撤销',
      run: async () => {
        await entries.restore(e.id)
      },
    },
  })
}

function tapDelete() {
  if (!confirmDelete.value) {
    confirmDelete.value = true
    if (confirmTimer) clearTimeout(confirmTimer)
    confirmTimer = setTimeout(() => (confirmDelete.value = false), 3000)
    return
  }
  if (confirmTimer) clearTimeout(confirmTimer)
  void doDelete()
}
</script>

<template>
  <div class="space-y-5">
    <header class="flex items-center gap-2">
      <button class="btn-ghost !px-3 !py-2" @click="router.back()">
        <ChevronLeft :size="20" />
      </button>
      <h1 class="text-title">编辑记录</h1>
    </header>

    <div v-if="loading" class="card text-center text-sm text-ink-faint">加载中…</div>

    <template v-else-if="entry">
      <!-- 时间 -->
      <section class="card space-y-2">
        <label class="text-sm font-semibold text-ink-muted">时间</label>
        <input v-model="consumedAtLocal" type="datetime-local" class="input tabular" />
      </section>

      <!-- 饮品 -->
      <section class="card space-y-3">
        <label class="text-sm font-semibold text-ink-muted">饮品</label>
        <select v-model="drinkId" class="input" @change="pickDrink(($event.target as HTMLSelectElement).value)">
          <option v-for="d in drinksStore.drinks" :key="d.id" :value="d.id">
            {{ d.icon ?? '🍺' }} {{ d.name }}
          </option>
        </select>
      </section>

      <!-- 容量 -->
      <section class="card space-y-3">
        <label class="text-sm font-semibold text-ink-muted">容量 (ml)</label>
        <div class="flex flex-wrap gap-2">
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
        <input
          v-model.number="volumeMl"
          type="number"
          min="1"
          max="5000"
          class="input tabular"
          placeholder="自定义容量"
        />
      </section>

      <!-- 单价与备注 -->
      <section class="card space-y-3">
        <label class="text-sm font-semibold text-ink-muted">花费（{{ settings.currency }}，可选）</label>
        <input
          v-model.number="price"
          type="number"
          min="0"
          step="0.5"
          class="input tabular"
          placeholder="留空表示不计花费"
        />
        <label class="text-sm font-semibold text-ink-muted">备注（可选）</label>
        <textarea v-model="note" rows="2" class="input resize-none" placeholder="想了点什么？" />
      </section>

      <!-- 换算预览：数据可见原则 -->
      <div class="px-1 text-xs text-ink-faint">
        按当前设置，这杯约
        <span class="tabular font-semibold text-ink-muted">{{ fmtUnits(previewUnits) }}</span>
        个标准单位（1 单位 = {{ settings.unitDefG }}g 纯酒精）
      </div>

      <!-- 操作 -->
      <div class="flex gap-3">
        <button class="btn-primary flex-1" :disabled="!volumeMl || volumeMl <= 0" @click="save">
          保存
        </button>
        <button
          class="btn flex items-center gap-2"
          :class="confirmDelete ? 'bg-accent text-white' : 'bg-paper-soft text-accent hover:bg-accent-soft/40'"
          @click="tapDelete"
        >
          <Trash2 :size="18" />
          {{ confirmDelete ? '再点一次确认' : '删除' }}
        </button>
      </div>
    </template>
  </div>
</template>
