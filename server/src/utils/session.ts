import { randomBytes } from 'node:crypto'

/**
 * 生成 32 字节密码学安全随机字符串（base64url，无填充）
 */
export function newSessionId(): string {
  return randomBytes(32).toString('base64url')
}

export function sessionTtlMs(): number {
  const s = Number(process.env.SESSION_TTL_SECONDS ?? 60 * 60 * 24 * 60)
  return s * 1000
}
