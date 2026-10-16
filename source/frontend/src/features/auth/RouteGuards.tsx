import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { homeForRole } from './config'
import { useAuth } from './AuthContext'
import type { UserRole } from './types'
import { useTenant } from '@/TenantContext'

function AuthLoadingScreen() {
  return <div className="grid min-h-screen place-items-center bg-[#F6F8FB] px-6">
    <div className="text-center">
      <div className="mx-auto h-9 w-9 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
      <p className="mt-4 text-sm font-medium text-slate-600">Menyiapkan workspace appleEdu...</p>
    </div>
  </div>
}

export function RequireAuth() {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()
  const { isLandlord } = useTenant()

  if (isLoading) return <AuthLoadingScreen />

  if (!isAuthenticated) {
    return <Navigate to={isLandlord ? '/superadmin/login' : '/login'} replace state={{ from: location.pathname }} />
  }

  return <Outlet />
}

export function RequirePortal({ portal }: { portal: 'tenant' | 'superadmin' }) {
  const { isLandlord } = useTenant()

  if (isLandlord !== (portal === 'superadmin')) {
    return <Navigate to={isLandlord ? '/superadmin/login' : '/login'} replace />
  }

  return <Outlet />
}

export function RequireRole({ role, children }: { role: UserRole; children: ReactNode }) {
  const { user, isLoading } = useAuth()
  if (isLoading) return <AuthLoadingScreen />
  if (!user) return <Navigate to="/login" replace />
  if (user.role !== role) return <Navigate to={homeForRole(user.role)} replace />
  return children
}

export function RequireAnyRole({ roles, children }: { roles: UserRole[]; children: ReactNode }) {
  const { user, isLoading } = useAuth()
  if (isLoading) return <AuthLoadingScreen />
  if (!user) return <Navigate to="/login" replace />
  if (!roles.includes(user.role)) return <Navigate to={homeForRole(user.role)} replace />
  return children
}

export function PublicOnly({ children }: { children: ReactNode }) {
  const { user, isLoading, logout } = useAuth()
  const { isLandlord } = useTenant()

  if (isLoading) return <AuthLoadingScreen />

  if (user) {
    const belongsToPortal = isLandlord
      ? user.role === 'superadmin'
      : user.role !== 'superadmin'

    if (belongsToPortal) {
      return <Navigate to={homeForRole(user.role)} replace />
    }

    return <div className="grid min-h-screen place-items-center bg-[#F6F8FB] px-6">
      <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <h1 className="text-lg font-bold text-slate-900">Sesi berasal dari portal berbeda</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">Keluar dari sesi ini sebelum masuk ke portal yang sedang dibuka.</p>
        <button onClick={() => void logout()} className="mt-5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white">Keluar</button>
      </div>
    </div>
  }

  return children
}

export function RootRedirect() {
  const { user, isLoading } = useAuth()
  const { isLandlord } = useTenant()

  if (isLoading) return <AuthLoadingScreen />

  if (isLandlord) {
    return <Navigate to={user?.role === 'superadmin' ? homeForRole(user.role) : '/superadmin/login'} replace />
  }

  return <Navigate to={user && user.role !== 'superadmin' ? homeForRole(user.role) : '/login'} replace />
}
