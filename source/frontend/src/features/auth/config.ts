import type { UserRole } from './types'

export const ROLE_LABEL: Record<UserRole, string> = {
  student: 'Siswa',
  teacher: 'Guru',
  admin: 'Admin',
}

export const ROLE_HOME: Record<UserRole, string> = {
  student: '/student',
  teacher: '/teacher',
  admin: '/admin',
}

export function homeForRole(role: string): string {
  switch (role) {
    case 'admin':
    case 'super_admin':
      return ROLE_HOME.admin
    case 'teacher':
    case 'guru':
      return ROLE_HOME.teacher
    case 'student':
    case 'siswa':
      return ROLE_HOME.student
    default:
      return '/login'
  }
}
