import { apiRequest } from '@/lib/api/client'

export type ParentStudentInfo = {
  id: number
  name: string
  nis?: string | null
  nisn?: string | null
  gender?: string | null
  birth_date?: string | null
  parent_name?: string | null
  parent_phone?: string | null
  class_group?: {
    id: number
    name: string
    grade_level?: number
    academic_year?: string
    homeroom_teacher?: {
      name: string
      phone?: string | null
      email?: string | null
    } | null
  } | null
}

export type ParentAttendanceInfo = {
  rate_percent: number
  total_sessions: number
  present: number
  late: number
  sick: number
  excused: number
  unexcused: number
  recent: Array<{
    id: number
    status: string
    status_label: string
    recorded_at: string | null
    subject: string
    notes?: string | null
  }>
}

export type ParentAssignmentInfo = {
  total_submitted: number
  recent: Array<{
    id: number
    assignment_title: string
    subject: string
    status: string
    score: number | null
    submitted_at: string | null
    graded_at: string | null
    teacher_feedback?: string | null
  }>
}

export type ParentQuizInfo = {
  total_completed: number
  average_score: number
  recent: Array<{
    id: number
    quiz_title: string
    subject: string
    score: number | null
    completed_at: string | null
    violations_count: number
  }>
}

export type ParentScheduleItem = {
  id: number
  day_of_week: number
  start_time: string
  end_time: string
  subject: string
  teacher: string
  room?: string | null
}

export type ParentReportCardItem = {
  classroom_id: number
  subject_name: string
  subject_code: string
  teacher_name: string
  passing_grade: number
  final_score: number | null
  letter_grade: string
  result_status: string
  published_at?: string | null
}

export type ParentReportCardInfo = {
  is_published: boolean
  total_subjects: number
  published_subjects: number
  items: ParentReportCardItem[]
  average_score: number | null
}

export type ParentOverviewData = {
  student: ParentStudentInfo
  attendance: ParentAttendanceInfo
  assignments: ParentAssignmentInfo
  quizzes: ParentQuizInfo
  schedules: ParentScheduleItem[]
  report_card?: ParentReportCardInfo
  school: {
    name: string
    subdomain?: string
  }
}

export type VerifyParentResponse = {
  message: string
  token: string
  student: {
    id: number
    name: string
    username: string
    nis?: string
    nisn?: string
    parent_name?: string
  }
}

export const parentApi = {
  verify: (identifier: string, birth_date: string) =>
    apiRequest<VerifyParentResponse>('/parent/verify', {
      method: 'POST',
      body: JSON.stringify({ identifier, birth_date }),
    }),
  overview: (token?: string) => {
    const headers: Record<string, string> = {}
    if (token) {
      headers.Authorization = `Bearer ${token}`
    }
    return apiRequest<ParentOverviewData>('/parent/overview', {
      headers,
    })
  },
}
