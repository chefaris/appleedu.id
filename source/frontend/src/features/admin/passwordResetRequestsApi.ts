import { apiRequest, ensureCsrfCookie } from '@/lib/api/client'

export type PasswordResetRequest = {
  id: number
  identifier: string
  requested_at: string
  user: {
    id: string
    name: string
    username: string | null
    email: string
  }
}

export const passwordResetRequestsApi = {
  async list() {
    return apiRequest<{ data: PasswordResetRequest[] }>('/admin/password-reset-requests')
  },

  async reset(id: number, password: string, passwordConfirmation: string) {
    await ensureCsrfCookie()
    return apiRequest<{ message: string }>(`/admin/password-reset-requests/${id}/reset`, {
      method: 'PUT',
      body: JSON.stringify({ password, password_confirmation: passwordConfirmation }),
    })
  },
}
