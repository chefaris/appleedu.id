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
  plan: {
    id: number
    name: string
    price_yearly: number
    max_students?: number
    max_storage_gb?: number
    max_concurrent_cbt?: number
  } | null
  subscription: {
    id: number
    starts_at: string | null
    ends_at: string | null
    grace_period_ends_at: string | null
    is_active: boolean
  } | null
  billing_status: 'inactive' | 'expired' | 'expiring' | 'current'
}

export type TenantInvoice = {
  id: number
  invoice_number: string
  tenant_id: string
  plan_id: number | null
  title: string
  amount: number
  status: 'unpaid' | 'paid' | 'overdue' | 'cancelled'
  period_start: string | null
  period_end: string | null
  due_date: string
  paid_at: string | null
  payment_method: string | null
  notes: string | null
  items: Array<{ description: string; quantity: number; unit_price: number; total: number }> | null
  created_at: string
  updated_at: string
  tenant?: { id: string; name: string; school_code: string | null }
  plan?: { id: number; name: string; price_yearly: number }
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
  createTenant: (payload: { name: string; subdomain: string; school_code?: string; admin_name: string; admin_email: string; plan_id: number }) =>
    apiRequest<{ message: string; data: { id: string; name: string; domain: string; status: string; admin_email: string; initial_password: string } }>('/superadmin/tenants', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  retryTenantProvisioning: (id: string) =>
    apiRequest<{ message: string; data: { id: string; name: string; domain: string; status: string; admin_email: string; initial_password: string } }>(`/superadmin/tenants/${encodeURIComponent(id)}/retry`, {
      method: 'POST',
    }),
  updateTenant: (id: string, payload: { status?: string; plan_id?: number; ends_at?: string; grace_period_ends_at?: string }) =>
    apiRequest<{ message: string; data: { id: string; status: string } }>(`/superadmin/tenants/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  invoices: (params: { search?: string; status?: string; tenant_id?: string; page?: number } = {}) => {
    const query = new URLSearchParams()
    Object.entries(params).forEach(([key, value]) => {
      if (value) query.set(key, String(value))
    })
    return apiRequest<{ data: TenantInvoice[]; meta: TenantListMeta }>(`/superadmin/invoices${query.size ? `?${query}` : ''}`)
  },
  createInvoice: (payload: {
    tenant_id: string
    plan_id?: number
    title: string
    amount: number
    due_date: string
    period_start?: string
    period_end?: string
    payment_method?: string
    notes?: string
    items?: Array<{ description: string; quantity: number; unit_price: number; total: number }>
  }) =>
    apiRequest<{ message: string; data: TenantInvoice }>('/superadmin/invoices', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateInvoice: (id: number, payload: {
    status?: 'unpaid' | 'paid' | 'overdue' | 'cancelled'
    paid_at?: string
    payment_method?: string
    notes?: string
  }) =>
    apiRequest<{ message: string; data: TenantInvoice }>(`/superadmin/invoices/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  deleteInvoice: (id: number) =>
    apiRequest<{ message: string }>(`/superadmin/invoices/${id}`, {
      method: 'DELETE',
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
    name?: string
    email?: string
    current_password?: string
    password?: string
    password_confirmation?: string
  }) =>
    apiRequest<{ message: string; user?: any }>('/auth/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
}
