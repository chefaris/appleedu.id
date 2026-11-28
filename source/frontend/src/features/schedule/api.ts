import { apiRequest, ensureCsrfCookie } from '@/lib/api/client'

export type DayOfWeek = 1 | 2 | 3 | 4 | 5 | 6 | 7

export type ScheduleClassGroup = {
  id: number
  name: string
  grade_level: number
  homeroom_teacher_id?: number | null
  homeroom_teacher?: {
    id: number
    name: string
    teacher_profile?: {
      employee_no?: string
    }
  } | null
}

export type ScheduleSubject = {
  id: number
  name: string
  code: string
}

export type ScheduleTeacher = {
  id: number
  name: string
  email: string
}

export type ClassScheduleItem = {
  id: number
  school_id?: number
  class_group_id: number
  subject_id: number
  teacher_id: number
  day_of_week: DayOfWeek
  start_time: string
  end_time: string
  room?: string | null
  notes?: string | null
  class_group?: ScheduleClassGroup
  subject?: ScheduleSubject
  teacher?: ScheduleTeacher
  created_at?: string
  updated_at?: string
}

export type ScheduleOptions = {
  class_groups: ScheduleClassGroup[]
  subjects: ScheduleSubject[]
  teachers: ScheduleTeacher[]
  teaching_assignments?: Array<{
    id: number
    class_group_id: number
    subject_id: number
    teacher_id: number
  }>
}

export type ScheduleFilterParams = {
  class_group_id?: number | string
  teacher_id?: number | string
  day_of_week?: number | string
  view_all?: boolean
}

export type CreateSchedulePayload = {
  class_group_id: number
  subject_id: number
  teacher_id: number
  day_of_week: DayOfWeek
  start_time: string
  end_time: string
  room?: string
  notes?: string
}

type Data<T> = { data: T; message?: string }

async function json<T>(path: string, method: string, body?: unknown) {
  await ensureCsrfCookie()
  return apiRequest<Data<T>>(path, {
    method,
    body: body ? JSON.stringify(body) : undefined,
  })
}

export const scheduleApi = {
  list: (params?: ScheduleFilterParams) => {
    const query = new URLSearchParams()
    if (params?.class_group_id) query.set('class_group_id', String(params.class_group_id))
    if (params?.teacher_id) query.set('teacher_id', String(params.teacher_id))
    if (params?.day_of_week) query.set('day_of_week', String(params.day_of_week))
    if (params?.view_all) query.set('view_all', '1')
    const qs = query.toString() ? `?${query.toString()}` : ''
    return apiRequest<Data<ClassScheduleItem[]>>(`/schedules${qs}`)
  },
  options: () => apiRequest<Data<ScheduleOptions>>('/schedules/options'),
  create: (body: CreateSchedulePayload) => json<ClassScheduleItem>('/schedules', 'POST', body),
  update: (id: number, body: CreateSchedulePayload) => json<ClassScheduleItem>(`/schedules/${id}`, 'PUT', body),
  remove: async (id: number) => {
    await ensureCsrfCookie()
    return apiRequest<{ message: string }>(`/schedules/${id}`, { method: 'DELETE' })
  },
  bulkImport: (items: any[]) =>
    json<{ message: string; imported_count: number; skipped_count: number; skipped: any[] }>(
      '/schedules/bulk-import',
      'POST',
      { items }
    ),
}
