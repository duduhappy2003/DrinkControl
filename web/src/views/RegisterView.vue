<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronLeft } from 'lucide-vue-next'
import { useAccountStore } from '@/stores/account'
import { toast } from '@/utils/toast'

const router = useRouter()
const account = useAccountStore()

const email = ref('')
const password = ref('')
const invite = ref('')
const loading = ref(false)

async function submit() {
  if (!email.value || !password.value) {
    toast('请填写邮箱和密码')
    return
  }
  if (password.value.length < 8) {
    toast('密码至少 8 位')
    return
  }
  loading.value = true
  try {
    await account.register(email.value.trim(), password.value, invite.value.trim())
    toast('注册成功，正在同步')
    router.replace('/')
  } catch (err: any) {
    const map: Record<string, string> = {
      email_taken: '此邮箱已注册',
      invalid_invite: '邀请码无效或注册已关闭',
    }
    toast(map[err.code] ?? '注册失败：' + (err.message ?? err.code ?? '未知错误'))
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="space-y-5">
    <header class="flex items-center gap-2">
      <button class="btn-ghost !px-3 !py-2" @click="router.back()">
        <ChevronLeft :size="20" />
      </button>
      <h1 class="text-title">注册</h1>
    </header>

    <div class="card space-y-4">
      <div>
        <label class="mb-2 block text-sm text-ink-muted">邮箱</label>
        <input v-model="email" type="email" autocomplete="email" class="input" placeholder="you@example.com" />
      </div>
      <div>
        <label class="mb-2 block text-sm text-ink-muted">密码（至少 8 位）</label>
        <input v-model="password" type="password" autocomplete="new-password" class="input" />
      </div>
      <div>
        <label class="mb-2 block text-sm text-ink-muted">邀请码</label>
        <input v-model="invite" class="input" placeholder="来自朋友或站长" />
      </div>
    </div>

    <button class="btn-primary w-full" :disabled="loading" @click="submit">
      {{ loading ? '注册中…' : '注册' }}
    </button>

    <button class="btn-ghost w-full" @click="router.push('/login')">已有账号？去登录</button>

    <p class="px-1 text-xs leading-relaxed text-ink-faint">
      注册后，本地已有的记录（如果有）会自动关联到你的账号并上传，你可以在任意设备上通过登录看到相同数据。
    </p>
  </div>
</template>
