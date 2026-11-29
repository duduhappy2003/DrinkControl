// 邀请码校验（配置来自 Workers bindings）

export function checkInvite(code: string | undefined, inviteCodesEnv: string | undefined): boolean {
  const raw = inviteCodesEnv?.trim()
  if (!raw) return false // 未配置任何邀请码 = 关闭注册
  if (raw === '*') return true // 显式开放
  if (!code) return false
  const list = raw.split(',').map((s) => s.trim()).filter(Boolean)
  return list.includes(code.trim())
}
