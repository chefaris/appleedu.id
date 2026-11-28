import { apiRequest, ensureCsrfCookie } from '@/lib/api/client'

export interface LevelProgress {
  level: number
  title: string
  icon: string
  current_xp: number
  min_xp: number
  next_level_xp: number | null
  progress_percent: number
}

export interface BadgeItem {
  key: string
  title: string
  description: string
  icon: string
  color: string
  unlocked: boolean
}

export interface XpLogItem {
  id: number
  points: number
  activity_type: string
  title: string
  created_at: string
  time_ago: string
}

export interface GamificationOverview {
  student: {
    id: number
    name: string
    class_group_name?: string
    rank_in_class?: number
  }
  xp_points: number
  level: number
  level_title: string
  level_icon: string
  level_progress: LevelProgress
  streak_days: number
  badges: BadgeItem[]
  unlocked_badges_count: number
  total_badges_count: number
  recent_logs: XpLogItem[]
}

export interface LeaderboardEntry {
  rank: number
  student_id: number
  name: string
  nis?: string
  xp_points: number
  level: number
  level_title: string
  level_icon: string
  badges_count: number
  is_current_user: boolean
}

export interface LeaderboardResponse {
  class_group: { id: number; name: string } | null
  leaderboard: LeaderboardEntry[]
}

export const gamificationApi = {
  getOverview: async (studentId?: number): Promise<GamificationOverview> => {
    const url = studentId ? `/gamification/overview?student_id=${studentId}` : '/gamification/overview'
    return apiRequest<GamificationOverview>(url)
  },

  getLeaderboard: async (classGroupId?: number): Promise<LeaderboardResponse> => {
    const url = classGroupId ? `/gamification/leaderboard?class_group_id=${classGroupId}` : '/gamification/leaderboard'
    return apiRequest<LeaderboardResponse>(url)
  },

  sync: async (studentId?: number) => {
    await ensureCsrfCookie()
    return apiRequest<{ message: string; data: any }>('/gamification/sync', {
      method: 'POST',
      body: JSON.stringify(studentId ? { student_id: studentId } : {}),
      headers: { 'Content-Type': 'application/json' },
    })
  },

  award: async (studentId: number, points: number, title: string) => {
    await ensureCsrfCookie()
    return apiRequest<{ message: string; data: any }>('/gamification/award', {
      method: 'POST',
      body: JSON.stringify({ student_id: studentId, points, title }),
      headers: { 'Content-Type': 'application/json' },
    })
  },
}
