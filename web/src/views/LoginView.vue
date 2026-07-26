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
const loading = ref(false)

async function submit() {
  if (!email.value || !password.value) {
    toast('请填写邮箱和密码')
    return
  }
  loading.value = true
  try {
    await account.login(email.value.trim(), password.value)
    toast('登录成功，正在同步')
    router.replace('/')
  } catch (err: any) {
    if (err.code === 'invalid_credentials') toast('邮箱或密码错误')
    else toast('登录失败：' + (err.message ?? err.code ?? '未知错误'))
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
      <h1 class="text-title">登录</h1>
    </header>

    <div class="card space-y-4">
      <div>
        <label class="mb-2 block text-sm text-ink-muted">邮箱</label>
        <input v-model="email" type="email" autocomplete="email" class="input" placeholder="you@example.com" />
      </div>
      <div>
        <label class="mb-2 block text-sm text-ink-muted">密码</label>
        <input v-model="password" type="password" autocomplete="current-password" class="input" />
      </div>
    </div>

    <button class="btn-primary w-full" :disabled="loading" @click="submit">
      {{ loading ? '登录中…' : '登录' }}
    </button>

    <button class="btn-ghost w-full" @click="router.push('/register')">没有账号？去注册</button>

    <p class="px-1 text-xs leading-relaxed text-ink-faint">
      登录后你的记录会与服务器同步，可以在其他设备上继续使用。未登录也能完整使用本应用，
      数据只会保存在当前浏览器中。
    </p>
  </div>
</template>
