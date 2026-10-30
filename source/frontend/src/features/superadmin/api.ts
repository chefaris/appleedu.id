import { apiRequest } from '@/lib/api/client'

export type SuperAdminOverview = {
  tenants: number
  active: number
  trial: number
  suspended: number
  expiring: number
  expired: number
  active_plans: number
  annual_recurring_revenue: number
  root_domain: string
}

export type SubscriptionPlan = {
  id: number
  code: string
  name: string
  max_students: number
  max_storage_gb: number
  max_concurrent_cbt: number
  price_yearly: number
  features: string[] | null
  is_active: boolean
  subscriptions_count: number
}

export type ManagedTenant = {
  id: string
  name: string
  school_code: string | null
  status: string
  initial_admin: { name: string; email: string; username?: string } | null
  domain: string | null
  plan: { id: number; name: string; price_yearly: number } | null
  subscription: {
    id: number
    starts_at: string | null
    ends_at: string | null
    grace_period_ends_at: string | null
    is_active: boolean
  } | null
  billing_status: 'inactive' | 'expired' | 'expiring' | 'current'
  metrics?: {
    students: number
    max_students: number
    teachers: number
    max_teachers: number
    cbt_sessions: number
    max_cbt_sessions: number
  }
}

export type TenantListMeta = {
  current_page: number
  last_page: number
  per_page: number
  total: number
}

export type PlanPayload = Omit<SubscriptionPlan, 'id' | 'subscriptions_count'>

export const superAdminApi = {
  overview: () => apiRequest<{ data: SuperAdminOverview }>('/superadmin/overview'),
  plans: () => apiRequest<{ data: SubscriptionPlan[] }>('/superadmin/plans'),
  tenants: (params: { search?: string; status?: string; plan_id?: string; page?: number } = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (value) query.set(key, String(value))
    })
    return apiRequest<{ data: ManagedTenant[]; meta: TenantListMeta }>(`/superadmin/tenants${query.size ? `?${query}` : ''}`)
  },
  createTenant: (payload: { name: string; subdomain: string; school_code?: string; admin_name: string; admin_email: string; admin_username: string; admin_password: string; admin_password_confirmation: string; plan_id: number }) =>
    apiRequest<{ message: string; data: { id: string; name: string; domain: string; status: string; admin_email: string; admin_username: string; initial_password?: string } }>('/superadmin/tenants', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  retryTenantProvisioning: (id: string) =>
    apiRequest<{ message: string; data: { id: string; name: string; domain: string; status: string; admin_email: string; admin_username: string; initial_password: string } }>(`/superadmin/tenants/${encodeURIComponent(id)}/retry`, {
      method: 'POST',
    }),
  resetTenantAdminPassword: (id: string, password: string, passwordConfirmation: string) =>
    apiRequest<{ message: string }>(`/superadmin/tenants/${encodeURIComponent(id)}/admin-password`, {
      method: 'POST',
      body: JSON.stringify({ password, password_confirmation: passwordConfirmation }),
    }),
  updateTenant: (id: string, payload: { status?: string; plan_id?: number; ends_at?: string; grace_period_ends_at?: string }) =>
    apiRequest<{ message: string; data: { id: string; status: string } }>(`/superadmin/tenants/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteTenant: (id: string, confirm: string) =>
    apiRequest<{ message: string }>(`/superadmin/tenants/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      body: JSON.stringify({ confirm }),
    }),
  createPlan: (payload: Omit<PlanPayload, 'is_active'>) =>
    apiRequest<{ message: string; data: SubscriptionPlan }>('/superadmin/plans', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updatePlan: (id: number, payload: Partial<PlanPayload>) =>
    apiRequest<{ message: string; data: SubscriptionPlan }>(`/superadmin/plans/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  updateProfile: (payload: {
    name: string
    email: string
    current_password?: string
    password?: string
    password_confirmation?: string
  }) =>
    apiRequest<{ message: string; user: any }>('/superadmin/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
}
