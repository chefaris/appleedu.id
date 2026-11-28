import { apiRequest, ensureCsrfCookie } from '@/lib/api/client'

export type ReminderColor = 'blue' | 'emerald' | 'amber' | 'purple' | 'rose' | 'indigo'

export type PersonalReminder = {
  id: number
  user_id: number
  title: string
  description?: string | null
  reminder_date: string // "YYYY-MM-DD"
  reminder_time?: string | null // "HH:mm"
  color: ReminderColor
  is_completed: boolean
  is_global?: boolean
  audience?: 'all' | 'teacher' | 'student'
  creator_role?: string | null
  user?: {
    id: number
    name: string
    role: string
  }
  created_at?: string
  updated_at?: string
}

type Data<T> = { data: T; message?: string }

async function json<T>(path: string, method: string, body?: unknown) {
  await ensureCsrfCookie()
  return apiRequest<Data<T>>(path, {
    method,
    body: body ? JSON.stringify(body) : undefined,
  })
}

export const reminderApi = {
  list: (params?: { month?: string; start_date?: string; end_date?: string }) => {
    const query = new URLSearchParams()
    if (params?.month) query.set('month', params.month)
    if (params?.start_date) query.set('start_date', params.start_date)
    if (params?.end_date) query.set('end_date', params.end_date)
    const qs = query.toString() ? `?${query.toString()}` : ''
    return apiRequest<Data<PersonalReminder[]>>(`/reminders${qs}`)
  },
  create: (body: {
    title: string
    description?: string | null
    reminder_date: string
    reminder_time?: string | null
    color?: ReminderColor
    is_global?: boolean
    audience?: 'all' | 'teacher' | 'student'
  }) => json<PersonalReminder>('/reminders', 'POST', body),
  update: (
    id: number,
    body: Partial<{
      title: string
      description: string | null
      reminder_date: string
      reminder_time: string | null
      color: ReminderColor
      is_completed: boolean
      is_global: boolean
      audience: 'all' | 'teacher' | 'student'
    }>
  ) => json<PersonalReminder>(`/reminders/${id}`, 'PUT', body),
  remove: async (id: number) => {
    await ensureCsrfCookie()
    return apiRequest<{ message: string }>(`/reminders/${id}`, { method: 'DELETE' })
  },
}
