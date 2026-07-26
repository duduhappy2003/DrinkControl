<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronLeft, LogOut, RefreshCcw, KeyRound, Trash2 } from 'lucide-vue-next'
import { useAccountStore } from '@/stores/account'
import { authApi } from '@/api/auth'
import { toast } from '@/utils/toast'

const router = useRouter()
const account = useAccountStore()

onMounted(() => {
  if (!account.checked) account.refreshMe()
})

const showChangePw = ref(false)
const oldPw = ref('')
const newPw = ref('')

async function doSync() {
  toast('正在同步…')
  await account.sync()
  toast('同步完成')
}

async function doLogout() {
  await account.logout()
  toast('已登出')
  router.replace('/')
}

async function doChangePw() {
  if (newPw.value.length < 8) {
    toast('新密码至少 8 位')
    return
  }
  try {
    await authApi.changePassword(oldPw.value, newPw.value)
    toast('密码已更新，请重新登录')
    oldPw.value = ''
    newPw.value = ''
    showChangePw.value = false
  } catch (err: any) {
    if (err.code === 'invalid_credentials') toast('旧密码不正确')
    else toast('修改失败：' + (err.code ?? err.message))
  }
}

async function doDelete() {
  const pw = window.prompt('请输入密码以确认注销账号（此操作不可恢复）：')
  if (!pw) return
  if (!confirm('确定注销？服务器数据会被删除，本地数据保留。')) return
  try {
    await authApi.deleteAccount(pw)
    toast('账号已注销')
    await account.logout()
    router.replace('/')
  } catch (err: any) {
    if (err.code === 'invalid_credentials') toast('密码不正确')
    else toast('注销失败：' + (err.code ?? err.message))
  }
}
</script>

<template>
  <div class="space-y-5">
    <header class="flex items-center gap-2">
      <button class="btn-ghost !px-3 !py-2" @click="router.back()">
        <ChevronLeft :size="20" />
      </button>
      <h1 class="text-title">账号</h1>
    </header>

    <template v-if="account.user">
      <section class="card">
        <div class="text-xs text-ink-faint">已登录为</div>
        <div class="text-lg font-semibold">{{ account.user.email }}</div>
        <div v-if="account.lastSyncAt" class="mt-1 text-xs text-ink-faint">
          上次同步：{{ new Date(account.lastSyncAt).toLocaleString() }}
        </div>
      </section>

      <div class="space-y-2">
        <button class="btn-ghost w-full !justify-start" :disabled="account.syncing" @click="doSync">
          <RefreshCcw :size="18" /> {{ account.syncing ? '同步中…' : '立即同步' }}
        </button>
        <button class="btn-ghost w-full !justify-start" @click="showChangePw = !showChangePw">
          <KeyRound :size="18" /> 修改密码
        </button>
        <div v-if="showChangePw" class="card space-y-3">
          <input v-model="oldPw" type="password" class="input" placeholder="当前密码" />
          <input v-model="newPw" type="password" class="input" placeholder="新密码（至少 8 位）" />
          <button class="btn-primary w-full" @click="doChangePw">确认修改</button>
        </div>
        <button class="btn-ghost w-full !justify-start" @click="doLogout">
          <LogOut :size="18" /> 登出
        </button>
        <button class="btn-ghost w-full !justify-start !text-accent" @click="doDelete">
          <Trash2 :size="18" /> 注销账号
        </button>
      </div>
    </template>

    <template v-else>
      <div class="card text-center text-sm text-ink-faint">
        当前未登录。数据只保存在本浏览器。
      </div>
      <button class="btn-primary w-full" @click="router.push('/login')">登录</button>
      <button class="btn-ghost w-full" @click="router.push('/register')">注册新账号</button>
    </template>
  </div>
</template>
