import { api } from './client'
import type { Drink, Entry, Settings } from '@/types'

export interface PullResult {
  server_time: number
  drinks: Drink[]
  entries: Entry[]
  settings: Settings | null
}

export interface PushPayload {
  drinks?: Drink[]
  entries?: Entry[]
  settings?: Omit<Settings, 'user_id'>
}

export const syncApi = {
  pull(since: number) {
    return api.get<PullResult>(`/sync/pull?since=${since}`)
  },
  push(payload: PushPayload) {
    return api.post<{ ok: true; server_time: number }>('/sync/push', payload)
  },
}
