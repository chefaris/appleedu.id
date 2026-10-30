export type UserRole = 'student' | 'teacher' | 'admin' | 'superadmin'

export type AuthUser = {
  id: string
  name: string
  username: string
  email: string
  phone?: string | null
  whatsapp_url?: string | null
  role: UserRole
  initials: string
  school: string
  subtitle: string
}

export type LoginPayload = {
  identifier: string
  password: string
}
