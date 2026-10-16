import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { apiRequest } from '@/lib/api/client'
import { type TenantInfo, extractTenantSlug, getHostname, isLandlordHost } from '@/lib/tenant'

type TenantViewState = 'loading' | 'landlord' | 'tenant' | 'unavailable'

type TenantContextValue = {
  tenant: TenantInfo | null
  isLoading: boolean
  isLandlord: boolean
  slug: string | null
  status: TenantViewState
  refreshTenant: () => Promise<void>
}

const TenantContext = createContext<TenantContextValue | null>(null)

export function TenantProvider({ children }: { children: ReactNode }) {
  const [tenant, setTenant] = useState<TenantInfo | null>(null)
  const [status, setStatus] = useState<TenantViewState>('loading')

  async function refreshTenant() {
    const hostname = getHostname()
    const slug = extractTenantSlug(hostname)

    if (isLandlordHost(hostname) || !slug) {
      setTenant(null)
      setStatus('landlord')
      return
    }

    try {
      const response = await apiRequest<{ data: TenantInfo }>('/tenant-info')
      const nextTenant = response.data ?? {
        name: 'Pratama Kreatif Mandiri',
        school_name: 'Pratama Kreatif Mandiri',
        status: 'active',
        slug,
      }

      setTenant(nextTenant)
      setStatus('tenant')
    } catch {
      setTenant(null)
      setStatus('unavailable')
    }
  }

  useEffect(() => {
    void refreshTenant()
  }, [])

  const value = useMemo<TenantContextValue>(() => ({
    tenant,
    isLoading: status === 'loading',
    isLandlord: status === 'landlord' || isLandlordHost(getHostname()),
    slug: extractTenantSlug(getHostname()),
    status,
    refreshTenant,
  }), [tenant, status])

  return <TenantContext.Provider value={value}>{children}</TenantContext.Provider>
}

export function useTenant() {
  const context = useContext(TenantContext)

  if (!context) {
    throw new Error('useTenant must be used inside TenantProvider')
  }

  return context
}
