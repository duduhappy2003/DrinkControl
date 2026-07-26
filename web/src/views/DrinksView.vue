<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Pencil, Trash2, Plus } from 'lucide-vue-next'
import { useDrinksStore } from '@/stores/drinks'
import { categoryEmoji, categoryLabel } from '@/utils/alcohol'
import { toast } from '@/utils/toast'
import type { Drink, DrinkCategory } from '@/types'

const router = useRouter()
const drinks = useDrinksStore()

const tab = ref<'all' | 'mine'>('all')
const category = ref<DrinkCategory | 'all'>('all')

const cats: { key: DrinkCategory | 'all'; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'beer', label: '啤酒' },
  { key: 'wine', label: '葡萄酒' },
  { key: 'spirit', label: '烈酒' },
  { key: 'cocktail', label: '鸡尾酒' },
  { key: 'sake', label: '清酒' },
  { key: 'other', label: '其他' },
]

const list = computed(() => {
  let arr = drinks.drinks
  if (tab.value === 'mine') arr = arr.filter((d) => d.user_id !== null)
  if (category.value !== 'all') arr = arr.filter((d) => d.category === category.value)
  return arr
})

async function del(d: Drink) {
  if (d.user_id === null) {
    toast('内置饮品不能删除')
    return
  }
  await drinks.remove(d.id)
  toast(`已删除 ${d.name}`)
}

function edit(d: Drink) {
  if (d.user_id === null) {
    toast('内置饮品不可编辑，可"复制"后修改')
    return
  }
  router.push(`/drinks/${d.id}/edit`)
}
</script>

<template>
  <div class="space-y-5">
    <div class="flex items-center justify-between">
      <h1 class="text-title">饮品库</h1>
      <button class="btn-primary !py-2 !px-4 text-sm" @click="router.push('/drinks/new')">
        <Plus :size="16" /> 新建
      </button>
    </div>

    <div class="flex gap-2">
      <button
        class="flex-1 rounded-full py-1.5 text-sm font-medium"
        :class="tab === 'all' ? 'bg-ink text-paper' : 'bg-paper-soft text-ink-muted'"
        @click="tab = 'all'"
      >
        全部
      </button>
      <button
        class="flex-1 rounded-full py-1.5 text-sm font-medium"
        :class="tab === 'mine' ? 'bg-ink text-paper' : 'bg-paper-soft text-ink-muted'"
        @click="tab = 'mine'"
      >
        我的自定义
      </button>
    </div>

    <div class="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
      <button
        v-for="c in cats"
        :key="c.key"
        class="whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium"
        :class="category === c.key ? 'bg-ink text-paper' : 'bg-paper-soft text-ink-muted'"
        @click="category = c.key"
      >
        {{ c.label }}
      </button>
    </div>

    <div class="space-y-2">
      <div v-for="d in list" :key="d.id" class="card flex items-center gap-3 !p-3">
        <span class="text-2xl">{{ d.icon ?? categoryEmoji(d.category) }}</span>
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2">
            <span class="truncate font-semibold">{{ d.name }}</span>
            <span v-if="d.user_id === null" class="chip text-[10px] !py-0">内置</span>
          </div>
          <div class="text-xs text-ink-faint">
            {{ categoryLabel(d.category) }} · {{ (d.abv * 100).toFixed(1) }}% · {{ d.default_volume_ml }}ml
          </div>
        </div>
        <button class="btn-ghost !p-2" @click="edit(d)">
          <Pencil :size="16" />
        </button>
        <button v-if="d.user_id !== null" class="btn-ghost !p-2 !text-accent" @click="del(d)">
          <Trash2 :size="16" />
        </button>
      </div>
      <div v-if="!list.length" class="card text-center text-sm text-ink-faint">
        没有匹配的饮品
      </div>
    </div>
  </div>
</template>
