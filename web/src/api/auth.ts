import { api } from './client'

export interface AuthUser {
  id: string
  email: string
}

export const authApi = {
  register(email: string, password: string, invite: string) {
    return api.post<{ ok: true; user: AuthUser }>('/auth/register', { email, password, invite })
  },
  login(email: string, password: string) {
    return api.post<{ ok: true; user: AuthUser }>('/auth/login', { email, password })
  },
  logout() {
    return api.post<{ ok: true }>('/auth/logout')
  },
  me() {
    return api.get<{ user: AuthUser }>('/auth/me')
  },
  changePassword(oldPw: string, newPw: string) {
    return api.post<{ ok: true }>('/auth/change-password', {
      old_password: oldPw,
      new_password: newPw,
    })
  },
  deleteAccount(password: string) {
    return api.post<{ ok: true }>('/auth/delete-account', { password })
  },
}
