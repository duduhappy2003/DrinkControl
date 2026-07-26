// 与后端交互的基础 fetch 封装
// 开发时通过 Vite proxy 走 /api → localhost:3001；生产同域直接 /api

const BASE = '/api'

export interface ApiError {
  status: number
  code: string
  message?: string
}

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(BASE + path, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
    ...init,
  })
  const text = await res.text()
  const data = text ? JSON.parse(text) : {}
  if (!res.ok) {
    const err: ApiError = { status: res.status, code: data.error ?? 'error', message: data.message }
    throw err
  }
  return data as T
}

export const api = {
  get: <T>(path: string) => req<T>(path, { method: 'GET' }),
  post: <T>(path: string, body?: unknown) =>
    req<T>(path, { method: 'POST', body: body ? JSON.stringify(body) : undefined }),
}
