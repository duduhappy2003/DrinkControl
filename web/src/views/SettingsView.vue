<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronRight, Download, Upload, Trash2, BookOpen, Info, UserCircle2 } from 'lucide-vue-next'
import { useSettingsStore } from '@/stores/settings'
import { useDrinksStore } from '@/stores/drinks'
import { useEntriesStore } from '@/stores/entries'
import { useAccountStore } from '@/stores/account'
import { exportAll, importAll, clearAll, initDB, type FullBackup } from '@/db'
import { toast } from '@/utils/toast'
import type { Theme } from '@/types'

const router = useRouter()
const settings = useSettingsStore()
const drinks = useDrinksStore()
const entries = useEntriesStore()
const account = useAccountStore()

const fileInput = ref<HTMLInputElement | null>(null)

async function doExport() {
  const data = await exportAll()
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `drinkcontrol-backup-${new Date().toISOString().slice(0, 10)}.json`
  a.click()
  URL.revokeObjectURL(url)
  toast('已导出 JSON 备份')
}

async function exportCsv() {
  // 只导出 entries
  const [ds] = await Promise.all([exportAll()])
  const rows = [
    ['id', 'consumed_at', 'drink_name', 'category', 'volume_ml', 'abv', 'price', 'note'].join(','),
    ...ds.entries
      .filter((e) => !e.deleted_at)
      .map((e) =>
        [
          e.id,
          new Date(e.consumed_at).toISOString(),
          `"${e.drink_snapshot.name.replace(/"/g, '""')}"`,
          e.drink_snapshot.category,
          e.volume_ml,
          e.drink_snapshot.abv,
          e.price ?? '',
          `"${(e.note ?? '').replace(/"/g, '""')}"`,
        ].join(','),
      ),
  ].join('\n')
  const blob = new Blob([rows], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `drinkcontrol-entries-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
  toast('已导出 CSV')
}

function triggerImport() {
  fileInput.value?.click()
}

async function doImport(ev: Event) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const text = await file.text()
    const data = JSON.parse(text) as FullBackup
    await importAll(data)
    await initDB()
    await settings.load()
    await drinks.load()
    await entries.loadRecent()
    toast('导入完成')
  } catch (err) {
    toast('导入失败，请检查文件格式')
    console.error(err)
  } finally {
    input.value = ''
  }
}

async function doClear() {
  if (!confirm('确定清空所有数据？此操作不可恢复。')) return
  await clearAll()
  await initDB()
  await settings.load()
  await drinks.load()
  await entries.loadRecent()
  toast('已清空')
}

const themes: { key: Theme; label: string }[] = [
  { key: 'auto', label: '跟随系统' },
  { key: 'light', label: '浅色' },
  { key: 'dark', label: '深色' },
]

const currencies = [
  { code: 'CNY', label: '¥ 人民币' },
  { code: 'USD', label: '$ 美元' },
  { code: 'EUR', label: '€ 欧元' },
  { code: 'GBP', label: '£ 英镑' },
  { code: 'JPY', label: '¥ 日元' },
]

const unitDefs = [
  { g: 10, label: 'WHO 标准（10g）' },
  { g: 8, label: '英国单位（8g）' },
  { g: 14, label: '美国单位（14g）' },
]
</script>

<template>
  <div class="space-y-5">
    <h1 class="text-title">设置</h1>

    <!-- 账号 -->
    <section class="card">
      <button class="flex w-full items-center justify-between" @click="router.push('/account')">
        <div class="flex items-center gap-3">
          <UserCircle2 :size="18" class="text-ink-muted" />
          <div class="text-left">
            <div class="font-semibold">
              {{ account.user ? account.user.email : '未登录（本地存储）' }}
            </div>
            <div class="text-xs text-ink-faint">
              {{ account.user ? '点击查看账号与同步' : '点击登录或注册，多设备同步' }}
            </div>
          </div>
        </div>
        <ChevronRight :size="18" class="text-ink-faint" />
      </button>
    </section>

    <!-- 目标 -->
    <section class="card divide-y divide-neutral-200">
      <button
        class="flex w-full items-center justify-between py-3 first:pt-0 last:pb-0"
        @click="router.push('/goals')"
      >
        <div class="flex items-center gap-3">
          <BookOpen :size="18" class="text-ink-muted" />
          <div class="text-left">
            <div class="font-semibold">目标</div>
            <div class="text-xs text-ink-faint">
              {{ settings.dailyLimit ? `每日 ${settings.dailyLimit} · 每周 ${settings.weeklyLimit}` : '未设置' }}
            </div>
          </div>
        </div>
        <ChevronRight :size="18" class="text-ink-faint" />
      </button>
    </section>

    <!-- 单位与货币 -->
    <section class="card space-y-4">
      <div class="text-sm font-semibold text-ink-muted">计量</div>

      <div>
        <label class="mb-2 block text-sm text-ink-muted">标准酒精单位定义</label>
        <div class="space-y-2">
          <label
            v-for="u in unitDefs"
            :key="u.g"
            class="flex items-center justify-between rounded-xl bg-paper-soft px-3 py-2 text-sm"
          >
            <span>{{ u.label }}</span>
            <input
              type="radio"
              :value="u.g"
              :checked="settings.settings?.unit_definition_g === u.g"
              @change="settings.update({ unit_definition_g: u.g })"
            />
          </label>
        </div>
      </div>

      <div>
        <label class="mb-2 block text-sm text-ink-muted">货币</label>
        <select
          class="input"
          :value="settings.currency"
          @change="(e) => settings.update({ currency: (e.target as HTMLSelectElement).value })"
        >
          <option v-for="c in currencies" :key="c.code" :value="c.code">{{ c.label }}</option>
        </select>
      </div>

      <div>
        <label class="mb-2 block text-sm text-ink-muted">每周开始</label>
        <div class="flex gap-2">
          <button
            class="flex-1 rounded-full py-1.5 text-sm font-medium"
            :class="settings.weekStart === 1 ? 'bg-ink text-paper' : 'bg-paper-soft text-ink-muted'"
            @click="settings.update({ week_starts_on: 1 })"
          >
            周一
          </button>
          <button
            class="flex-1 rounded-full py-1.5 text-sm font-medium"
            :class="settings.weekStart === 0 ? 'bg-ink text-paper' : 'bg-paper-soft text-ink-muted'"
            @click="settings.update({ week_starts_on: 0 })"
          >
            周日
          </button>
        </div>
      </div>
    </section>

    <!-- 主题 -->
    <section class="card">
      <div class="mb-3 text-sm font-semibold text-ink-muted">主题</div>
      <div class="flex gap-2">
        <button
          v-for="t in themes"
          :key="t.key"
          class="flex-1 rounded-full py-1.5 text-sm font-medium"
          :class="settings.settings?.theme === t.key ? 'bg-ink text-paper' : 'bg-paper-soft text-ink-muted'"
          @click="settings.update({ theme: t.key })"
        >
          {{ t.label }}
        </button>
      </div>
    </section>

    <!-- 饮品库入口 -->
    <section class="card">
      <button
        class="flex w-full items-center justify-between"
        @click="router.push('/drinks')"
      >
        <div class="text-left">
          <div class="font-semibold">饮品库</div>
          <div class="text-xs text-ink-faint">管理内置与自定义饮品</div>
        </div>
        <ChevronRight :size="18" class="text-ink-faint" />
      </button>
    </section>

    <!-- 数据 -->
    <section class="card space-y-2">
      <div class="text-sm font-semibold text-ink-muted">数据</div>
      <button class="btn-ghost w-full !justify-start" @click="doExport">
        <Download :size="18" /> 导出完整备份（JSON）
      </button>
      <button class="btn-ghost w-full !justify-start" @click="exportCsv">
        <Download :size="18" /> 导出记录（CSV）
      </button>
      <button class="btn-ghost w-full !justify-start" @click="triggerImport">
        <Upload :size="18" /> 导入备份
      </button>
      <input ref="fileInput" type="file" accept="application/json" class="hidden" @change="doImport" />
      <button class="btn-ghost w-full !justify-start !text-accent" @click="doClear">
        <Trash2 :size="18" /> 清空所有数据
      </button>
    </section>

    <!-- 关于 -->
    <section class="card">
      <button
        class="flex w-full items-center justify-between"
        @click="router.push('/about')"
      >
        <div class="flex items-center gap-3">
          <Info :size="18" class="text-ink-muted" />
          <span class="font-semibold">关于</span>
        </div>
        <ChevronRight :size="18" class="text-ink-faint" />
      </button>
    </section>
  </div>
</template>
