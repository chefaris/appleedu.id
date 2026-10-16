import type { UserRole } from './types'

export function normalizeUserRole(role: string | null | undefined): UserRole | null {
  const normalized = String(role ?? '').trim().toLowerCase()

  switch (normalized) {
    case 'admin':
      return 'admin'
    case 'super_admin':
    case 'superadmin':
    case 'super-admin':
      return 'superadmin'
    case 'teacher':
    case 'guru':
      return 'teacher'
    case 'student':
    case 'siswa':
      return 'student'
    default:
      return null
  }
}

export const ROLE_LABEL: Record<UserRole, string> = {
  student: 'Siswa',
  teacher: 'Guru',
  admin: 'Admin',
  superadmin: 'Superadmin',
}

export const ROLE_HOME: Record<UserRole, string> = {
  student: '/student',
  teacher: '/teacher',
  admin: '/admin',
  superadmin: '/superadmin',
}

export function homeForRole(role: string): string {
  const normalizedRole = normalizeUserRole(role)
  return normalizedRole ? ROLE_HOME[normalizedRole] : '/login'
}
