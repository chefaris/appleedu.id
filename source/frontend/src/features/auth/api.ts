import { apiRequest, ensureCsrfCookie } from '@/lib/api/client'
import type { AuthUser, LoginPayload } from './types'

type AuthResponse = {
  message?: string
  user: Omit<AuthUser, 'role'> & { role: string }
}

export const authApi = {
  async login(payload: LoginPayload) {
    await ensureCsrfCookie()
    return apiRequest<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async updateProfile(payload: {
    name: string
    email: string
    avatar_url?: string | null
    current_password?: string
    password?: string
    password_confirmation?: string
  }) {
    await ensureCsrfCookie()
    return apiRequest<AuthResponse>('/auth/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    })
  },

  async requestPasswordReset(identifier: string) {
    return apiRequest<{ message: string }>('/password-reset-requests', {
      method: 'POST',
      body: JSON.stringify({ identifier }),
    })
  },

  async me() {
    return apiRequest<{ user: Omit<AuthUser, 'role'> & { role: string } }>('/auth/me')
  },

  async logout() {
    await ensureCsrfCookie()
    return apiRequest<{ message: string }>('/auth/logout', {
      method: 'POST',
    })
  },
}
