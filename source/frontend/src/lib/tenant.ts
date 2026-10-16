export type TenantStatus = 'active' | 'trial' | 'grace_period' | 'expired' | 'suspended' | 'terminated' | 'provisioning' | 'failed'

export type TenantInfo = {
  id?: string
  name: string
  school_name?: string
  slug?: string
  domain?: string
  logo?: string | null
  status: TenantStatus
  is_landlord?: boolean
  features?: string[]
  license?: {
    status?: string
    grace_period?: boolean
    ends_at?: string | null
    grace_period_ends_at?: string | null
  }
}

const CENTRAL_ROOT_DOMAINS = ['appleedu.id', 'demo.appleedu.id']
const TENANT_ROOT_DOMAINS = ['demo.appleedu.id', 'appleedu.id']

export function getHostname(): string {
  if (typeof window === 'undefined') {
    return ''
  }

  return window.location.hostname.toLowerCase()
}

export function isLandlordHost(hostname: string): boolean {
  const normalized = hostname.toLowerCase()
  return ['localhost', '127.0.0.1', ...CENTRAL_ROOT_DOMAINS].includes(normalized)
    || normalized.startsWith('admin.')
}

export function extractTenantSlug(hostname: string): string | null {
  const normalized = hostname.toLowerCase()

  if (isLandlordHost(normalized)) {
    return null
  }

  if (normalized.endsWith('.localhost')) {
    return normalized.replace(/\.localhost$/, '')
  }

  for (const rootDomain of TENANT_ROOT_DOMAINS) {
    const suffix = `.${rootDomain}`
    if (normalized.endsWith(suffix)) {
      return normalized.slice(0, -suffix.length)
    }
  }

  return null
}

export function getTenantLabel(tenant?: TenantInfo | null): string {
  if (!tenant) return 'appleEdu'

  return tenant.name || tenant.school_name || 'appleEdu'
}
