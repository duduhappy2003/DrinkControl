// Session ID 生成 — Web Crypto API（Workers 不支持 node:crypto）

/**
 * 生成 32 字节密码学安全随机字符串（base64url，无填充）
 */
export function newSessionId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(32))
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/**
 * Session 有效期（毫秒）。从 Workers binding 读取，默认 60 天
 */
export function sessionTtlMs(ttlSecondsEnv?: string): number {
  const s = Number(ttlSecondsEnv ?? 60 * 60 * 24 * 60)
  return (Number.isFinite(s) && s > 0 ? s : 60 * 60 * 24 * 60) * 1000
}
