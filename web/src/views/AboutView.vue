<script setup lang="ts">
import { useRouter } from 'vue-router'
import { ChevronLeft } from 'lucide-vue-next'

const router = useRouter()
</script>

<template>
  <div class="space-y-5">
    <header class="flex items-center gap-2">
      <button class="btn-ghost !px-3 !py-2" @click="router.back()">
        <ChevronLeft :size="20" />
      </button>
      <h1 class="text-title">关于</h1>
    </header>

    <section class="card space-y-3 text-sm leading-relaxed text-ink-muted">
      <div>
        <div class="text-title text-ink">知饮</div>
        <div class="text-xs text-ink-faint">ZhiYin · v0.2.0 (M3)</div>
      </div>

      <p>
        知饮，取「知道自己饮了什么」之意。一款克制型饮酒记录工具：
        不评判、不施压、不提醒，只把你喝了什么、花了多少、摄入多少热量忠实地呈现出来。
      </p>

      <p>
        当前阶段的数据只存在你自己的浏览器里，不上传任何服务器。
        清除浏览器数据会导致丢失，建议在"设置 → 数据"里定期导出备份。
      </p>

      <p class="text-xs text-ink-faint">
        本工具仅供个人记录，不构成任何医疗建议。
        如有饮酒健康问题，请咨询医生。
      </p>
    </section>
  </div>
</template>
