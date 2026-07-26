import { hash, verify } from '@node-rs/argon2'

// Argon2id 参数：平衡安全与性能（2C VPS 上单次 ~50ms）
const OPTS = {
  memoryCost: 19456, // KiB (~19 MB)
  timeCost: 2,
  parallelism: 1,
}

export function hashPassword(plain: string): Promise<string> {
  return hash(plain, OPTS)
}

export function verifyPassword(hashStr: string, plain: string): Promise<boolean> {
  return verify(hashStr, plain, OPTS)
}
