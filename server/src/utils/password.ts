// 密码哈希 — PBKDF2-HMAC-SHA256（Web Crypto API）
//
// 说明：原方案用 @node-rs/argon2（原生 Rust 模块），Cloudflare Workers 无法运行原生模块，
// 且纯 JS/WASM 的 Argon2 内存参数会超出 Workers 免费版 10ms CPU 限制。
// 改用 Workers 原生实现的 PBKDF2（BoringSSL），迭代次数存进哈希串，后续可平滑升级。
//
// 存储格式：pbkdf2$<iterations>$<salt_base64url>$<hash_base64url>

const DEFAULT_ITERATIONS = 50_000
const SALT_BYTES = 16
const HASH_BYTES = 32

function toBase64Url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

function fromBase64Url(str: string): Uint8Array {
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4)
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

async function derive(password: string, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  )
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations },
    keyMaterial,
    HASH_BYTES * 8,
  )
  return new Uint8Array(bits)
}

/** 恒定时间比较，防止时序侧信道 */
function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i]
  return diff === 0
}

export async function hashPassword(plain: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES))
  const hash = await derive(plain, salt, DEFAULT_ITERATIONS)
  return `pbkdf2$${DEFAULT_ITERATIONS}$${toBase64Url(salt)}$${toBase64Url(hash)}`
}

export async function verifyPassword(stored: string, plain: string): Promise<boolean> {
  const parts = stored.split('$')
  if (parts.length !== 4 || parts[0] !== 'pbkdf2') return false
  const iterations = Number(parts[1])
  if (!Number.isInteger(iterations) || iterations < 1 || iterations > 10_000_000) return false
  try {
    const salt = fromBase64Url(parts[2])
    const expected = fromBase64Url(parts[3])
    const actual = await derive(plain, salt, iterations)
    return constantTimeEqual(actual, expected)
  } catch {
    return false
  }
}
