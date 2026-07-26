<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronLeft, Check } from 'lucide-vue-next'
import { useDrinksStore } from '@/stores/drinks'
import { toast } from '@/utils/toast'
import type { DrinkCategory } from '@/types'

const route = useRoute()
const router = useRouter()
const drinks = useDrinksStore()

const editingId = computed(() => (route.params.id as string) ?? '')
const isEdit = computed(() => !!editingId.value)

const name = ref('')
const category = ref<DrinkCategory>('beer')
const abvPct = ref(5) // 百分比整数，保存时 / 100
const defaultVolume = ref(330)
const kcalPer100 = ref(42)
const defaultPrice = ref<number | null>(null)
const icon = ref('🍺')

const cats: { key: DrinkCategory; label: string; emoji: string }[] = [
  { key: 'beer', label: '啤酒', emoji: '🍺' },
  { key: 'wine', label: '葡萄酒', emoji: '🍷' },
  { key: 'spirit', label: '烈酒', emoji: '🥃' },
  { key: 'cocktail', label: '鸡尾酒', emoji: '🍸' },
  { key: 'sake', label: '清酒 / 梅酒', emoji: '🍶' },
  { key: 'other', label: '其他', emoji: '🥤' },
]

onMounted(() => {
  if (isEdit.value) {
    const d = drinks.byId(editingId.value)
    if (d) {
      name.value = d.name
      category.value = d.category
      abvPct.value = d.abv * 100
      defaultVolume.value = d.default_volume_ml
      kcalPer100.value = d.kcal_per_100ml
      defaultPrice.value = d.default_price
      icon.value = d.icon ?? '🥤'
    }
  }
})

async function save() {
  if (!name.value.trim()) {
    toast('请输入名称')
    return
  }
  if (isEdit.value) {
    await drinks.update(editingId.value, {
      name: name.value.trim(),
      category: category.value,
      abv: abvPct.value / 100,
      default_volume_ml: defaultVolume.value,
      kcal_per_100ml: kcalPer100.value,
      default_price: defaultPrice.value,
      icon: icon.value,
    })
    toast('已保存')
  } else {
    await drinks.add({
      user_id: 'local',
      name: name.value.trim(),
      category: category.value,
      abv: abvPct.value / 100,
      default_volume_ml: defaultVolume.value,
      kcal_per_100ml: kcalPer100.value,
      default_price: defaultPrice.value,
      icon: icon.value,
      is_favorite: 0,
      sort_order: 999,
    })
    toast('已创建')
  }
  router.back()
}
</script>

<template>
  <div class="space-y-5">
    <header class="flex items-center gap-2">
      <button class="btn-ghost !px-3 !py-2" @click="router.back()">
        <ChevronLeft :size="20" />
      </button>
      <h1 class="text-title">{{ isEdit ? '编辑饮品' : '新建饮品' }}</h1>
    </header>

    <div class="card space-y-4">
      <div>
        <label class="mb-2 block text-sm text-ink-muted">名称</label>
        <input v-model="name" class="input" placeholder="例如：家里的自酿" maxlength="40" />
      </div>

      <div>
        <label class="mb-2 block text-sm text-ink-muted">分类</label>
        <div class="grid grid-cols-3 gap-2">
          <button
            v-for="c in cats"
            :key="c.key"
            class="rounded-xl border-2 py-3 text-sm transition"
            :class="
              category === c.key
                ? 'border-ink bg-ink text-paper'
                : 'border-neutral-200 bg-paper-soft text-ink-muted'
            "
            @click="
              () => {
                category = c.key
                icon = c.emoji
              }
            "
          >
            <div class="text-xl">{{ c.emoji }}</div>
            <div class="mt-0.5">{{ c.label }}</div>
          </button>
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="mb-2 block text-sm text-ink-muted">酒精度 %</label>
          <input v-model.number="abvPct" type="number" min="0" max="100" step="0.1" class="input tabular" />
        </div>
        <div>
          <label class="mb-2 block text-sm text-ink-muted">默认容量 ml</label>
          <input v-model.number="defaultVolume" type="number" min="1" max="2000" class="input tabular" />
        </div>
      </div>

      <div class="grid grid-cols-2 gap-3">
        <div>
          <label class="mb-2 block text-sm text-ink-muted">热量 kcal/100ml</label>
          <input v-model.number="kcalPer100" type="number" min="0" max="500" class="input tabular" />
        </div>
        <div>
          <label class="mb-2 block text-sm text-ink-muted">参考单价（可空）</label>
          <input v-model.number="defaultPrice" type="number" min="0" step="0.01" class="input tabular" />
        </div>
      </div>

      <div>
        <label class="mb-2 block text-sm text-ink-muted">图标 emoji</label>
        <input v-model="icon" class="input text-2xl" maxlength="4" />
      </div>
    </div>

    <button class="btn-primary w-full" @click="save">
      <Check :size="18" /> 保存
    </button>
  </div>
</template>
