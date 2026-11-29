import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import {
  Activity, AlertTriangle, BadgeDollarSign, Building2, CalendarClock, Check,
  ChevronLeft, ChevronRight, Copy, CreditCard, ExternalLink, Gauge,
  Globe, HardDrive, LogOut, Megaphone, Plus, RefreshCw, Search,
  Server, ShieldCheck, SlidersHorizontal, Sparkles, Users, X,
} from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '@/features/auth/AuthContext'
import {
  superAdminApi,
  type ManagedTenant,
  type PlanPayload,
  type SubscriptionPlan,
  type SuperAdminOverview,
  type TenantListMeta,
} from '@/features/superadmin/api'

type PortalView = 'overview' | 'schools' | 'trials' | 'expiring' | 'expired' | 'billing' | 'plans'
type PlanForm = {
  code: string
  name: string
  max_students: string
  max_storage_gb: string
  max_concurrent_cbt: string
  price_yearly: string
  features: string
}

type AnnouncementConfig = {
  active: boolean
  title: string
  message: string
  level: 'info' | 'warning' | 'maintenance'
}

const navigation: { id: PortalView; label: string; icon: typeof Gauge }[] = [
  { id: 'overview', label: 'Ringkasan', icon: Gauge },
  { id: 'schools', label: 'Sekolah & Subdomain', icon: Building2 },
  { id: 'trials', label: 'Masa Trial', icon: Sparkles },
  { id: 'expiring', label: 'Akan Kedaluwarsa', icon: CalendarClock },
  { id: 'expired', label: 'Kedaluwarsa', icon: AlertTriangle },
  { id: 'billing', label: 'Billing & Siklus', icon: CreditCard },
  { id: 'plans', label: 'Katalog Paket', icon: SlidersHorizontal },
]

const statusOptions = ['trial', 'active', 'grace_period', 'suspended', 'expired', 'terminated'] as const

const emptyPlanForm: PlanForm = {
  code: '',
  name: '',
  max_students: '',
  max_storage_gb: '',
  max_concurrent_cbt: '',
  price_yearly: '',
  features: '',
}

const inputClass = 'min-h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-xs outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 disabled:bg-slate-50 disabled:text-slate-400'

function currency(amount: number) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amount)
}

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Permintaan gagal. Silakan coba kembali.'
}

function asPlanPayload(form: PlanForm): Omit<PlanPayload, 'is_active'> {
  return {
    code: form.code.trim().toLowerCase(),
    name: form.name.trim(),
    max_students: Number(form.max_students),
    max_storage_gb: Number(form.max_storage_gb),
    max_concurrent_cbt: Number(form.max_concurrent_cbt),
    price_yearly: Number(form.price_yearly),
    features: form.features.split(',').map(feature => feature.trim()).filter(Boolean),
  }
}

function planToForm(plan: SubscriptionPlan): PlanForm {
  return {
    code: plan.code,
    name: plan.name,
    max_students: String(plan.max_students),
    max_storage_gb: String(plan.max_storage_gb),
    max_concurrent_cbt: String(plan.max_concurrent_cbt),
    price_yearly: String(plan.price_yearly),
    features: plan.features?.join(', ') ?? '',
  }
}

function getTenantPortalUrl(tenant: ManagedTenant): string {
  if (!tenant.domain) return '#'
  const isLocal = typeof window !== 'undefined' && (window.location.hostname.includes('localhost') || window.location.hostname === '127.0.0.1')
  if (isLocal) {
    const port = window.location.port ? `:${window.location.port}` : ''
    const sub = tenant.domain.split('.')[0]
    return `http://${sub}.localhost${port}`
  }
  return `https://${tenant.domain}`
}

export default function SuperAdminDashboard() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user, logout } = useAuth()
  const viewParam = searchParams.get('view') as PortalView | null
  const view: PortalView = navigation.some(item => item.id === viewParam) ? viewParam! : 'overview'

  const [overview, setOverview] = useState<SuperAdminOverview | null>(null)
  const [plans, setPlans] = useState<SubscriptionPlan[]>([])
  const [tenants, setTenants] = useState<ManagedTenant[]>([])
  const [tenantMeta, setTenantMeta] = useState<TenantListMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // Filter & pagination states
  const [tenantSearch, setTenantSearch] = useState('')
  const [tenantStatus, setTenantStatus] = useState('')
  const [tenantPlan, setTenantPlan] = useState('')
  const [tenantPage, setTenantPage] = useState(1)

  // Drawer / Modal states
  const [isAddSchoolOpen, setIsAddSchoolOpen] = useState(false)
  const [schoolForm, setSchoolForm] = useState({ name: '', subdomain: '', school_code: '', admin_name: '', admin_email: '', plan_id: '' })
  const [newTenantCredentials, setNewTenantCredentials] = useState<{ domain: string; adminEmail: string; password: string; name: string } | null>(null)
  const [editingBillingTenant, setEditingBillingTenant] = useState<ManagedTenant | null>(null)
  const [billingModalForm, setBillingModalForm] = useState({ planId: '', endsAt: '', graceEndsAt: '' })

  // Plan editing
  const [planForm, setPlanForm] = useState<PlanForm>(emptyPlanForm)
  const [editingPlanId, setEditingPlanId] = useState<number | null>(null)

  // System Announcement
  const [isAnnouncementOpen, setIsAnnouncementOpen] = useState(false)
  const [announcement, setAnnouncement] = useState<AnnouncementConfig>(() => {
    try {
      const saved = localStorage.getItem('appleedu_saas_announcement')
      if (saved) return JSON.parse(saved)
    } catch {
      // fallback
    }
    return { active: false, title: 'Pemeliharaan Terjadwal', message: 'Sistem appleEdu akan melakukan pemeliharaan infrastruktur rutin pada akhir pekan.', level: 'maintenance' }
  })

  async function loadOverviewAndPlans() {
    const [overviewResponse, plansResponse] = await Promise.all([
      superAdminApi.overview(),
      superAdminApi.plans(),
    ])
    setOverview(overviewResponse.data)
    setPlans(plansResponse.data)
    setSchoolForm(current => ({
      ...current,
      plan_id: plansResponse.data.some(plan => plan.id === Number(current.plan_id) && plan.is_active)
        ? current.plan_id
        : String(plansResponse.data.find(plan => plan.is_active)?.id ?? ''),
    }))
  }

  async function loadTenants(page = tenantPage) {
    const response = await superAdminApi.tenants({
      search: tenantSearch.trim() || undefined,
      status: view === 'trials' ? 'trial' : view === 'expiring' ? 'expiring' : view === 'expired' ? 'expired' : tenantStatus || undefined,
      plan_id: tenantPlan || undefined,
      page,
    })
    setTenants(response.data)
    setTenantMeta(response.meta)
  }

  async function load() {
    setLoading(true)
    setError('')
    try {
      await Promise.all([loadOverviewAndPlans(), loadTenants(tenantPage)])
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadOverviewAndPlans()
      .catch(cause => setError(errorMessage(cause)))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    setLoading(true)
    const timer = window.setTimeout(() => {
      void loadTenants(tenantPage)
        .catch(cause => setError(errorMessage(cause)))
        .finally(() => setLoading(false))
    }, 180)
    return () => window.clearTimeout(timer)
  }, [view, tenantSearch, tenantStatus, tenantPlan, tenantPage])

  function selectView(nextView: PortalView) {
    setSearchParams(nextView === 'overview' ? {} : { view: nextView })
    setTenantPage(1)
    setTenantStatus('')
    setTenantSearch('')
    setTenantPlan('')
  }

  async function signOut() {
    await logout()
    navigate('/login', { replace: true })
  }

  async function registerSchool(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await superAdminApi.createTenant({
        name: schoolForm.name.trim(),
        subdomain: schoolForm.subdomain.trim().toLowerCase(),
        school_code: schoolForm.school_code.trim() || undefined,
        admin_name: schoolForm.admin_name.trim(),
        admin_email: schoolForm.admin_email.trim(),
        plan_id: Number(schoolForm.plan_id),
      })
      setNewTenantCredentials({
        name: response.data.name,
        domain: response.data.domain,
        adminEmail: response.data.admin_email,
        password: response.data.initial_password,
      })
      setNotice(`Sekolah "${response.data.name}" berhasil diprovisikan di ${response.data.domain}.`)
      setSchoolForm(current => ({ ...current, name: '', subdomain: '', school_code: '', admin_name: '', admin_email: '' }))
      setIsAddSchoolOpen(false)
      await Promise.all([loadOverviewAndPlans(), loadTenants(1)])
      setTenantPage(1)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  async function retryProvisioning(tenant: ManagedTenant) {
    setError('')
    setNotice('')
    try {
      const response = await superAdminApi.retryTenantProvisioning(tenant.id)
      setNewTenantCredentials({
        name: response.data.name,
        domain: response.data.domain,
        adminEmail: response.data.admin_email,
        password: response.data.initial_password,
      })
      setNotice(`Sekolah "${response.data.name}" berhasil diprovisikan ulang.`)
      await Promise.all([loadOverviewAndPlans(), loadTenants()])
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  async function changeStatus(tenant: ManagedTenant, status: string) {
    setError('')
    setNotice('')
    try {
      await superAdminApi.updateTenant(tenant.id, { status })
      setNotice(`Status ${tenant.name} berhasil diubah menjadi ${status}.`)
      await Promise.all([loadOverviewAndPlans(), loadTenants()])
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  function openBillingModal(tenant: ManagedTenant) {
    setEditingBillingTenant(tenant)
    setBillingModalForm({
      planId: String(tenant.plan?.id ?? ''),
      endsAt: tenant.subscription?.ends_at ?? '',
      graceEndsAt: tenant.subscription?.grace_period_ends_at ?? '',
    })
  }

  async function saveBillingFromModal() {
    if (!editingBillingTenant) return
    if (!billingModalForm.planId) {
      setError('Silakan pilih paket langganan.')
      return
    }

    setSaving(true)
    setError('')
    setNotice('')
    try {
      await superAdminApi.updateTenant(editingBillingTenant.id, {
        plan_id: Number(billingModalForm.planId),
        ends_at: billingModalForm.endsAt || undefined,
        grace_period_ends_at: billingModalForm.graceEndsAt || undefined,
      })
      setNotice(`Billing untuk ${editingBillingTenant.name} berhasil diperbarui.`)
      setEditingBillingTenant(null)
      await Promise.all([loadOverviewAndPlans(), loadTenants()])
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  async function savePlan(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      if (editingPlanId) {
        await superAdminApi.updatePlan(editingPlanId, asPlanPayload(planForm))
        setNotice('Paket kustom berhasil diperbarui.')
      } else {
        await superAdminApi.createPlan(asPlanPayload(planForm))
        setNotice('Paket kustom baru berhasil dibuat.')
      }
      setPlanForm(emptyPlanForm)
      setEditingPlanId(null)
      await loadOverviewAndPlans()
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  async function togglePlan(plan: SubscriptionPlan) {
    setError('')
    setNotice('')
    try {
      await superAdminApi.updatePlan(plan.id, { is_active: !plan.is_active })
      setNotice(`Paket ${plan.name} ${plan.is_active ? 'dinonaktifkan' : 'diaktifkan'}.`)
      await loadOverviewAndPlans()
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  function saveAnnouncement(config: AnnouncementConfig) {
    setAnnouncement(config)
    try {
      localStorage.setItem('appleedu_saas_announcement', JSON.stringify(config))
      setNotice(config.active ? 'Siaran pengumuman aktif diterbitkan ke seluruh sekolah.' : 'Siaran pengumuman dinonaktifkan.')
    } catch {
      //
    }
    setIsAnnouncementOpen(false)
  }

  const rootDomain = overview?.root_domain || 'appleedu.id'
  const currentNav = navigation.find(item => item.id === view)!
  const hasSchoolList = view === 'schools' || view === 'trials' || view === 'expiring' || view === 'expired' || view === 'billing'

  return (
    <div className="min-h-screen bg-[#F6F8FB] font-sans text-slate-800 lg:grid lg:grid-cols-[250px_1fr]">
      {/* Sidebar Navigation */}
      <aside className="hidden flex-col border-r border-slate-200/90 bg-[#0B1528] text-white lg:flex">
        {/* Brand Header */}
        <div className="flex items-center gap-3 border-b border-slate-800/80 px-5 py-5">
          <div className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-white shadow-md shadow-blue-500/20">
            <ShieldCheck size={19} />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-bold tracking-tight text-white">appleEdu</span>
              <span className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[9px] font-semibold text-blue-300">SaaS</span>
            </div>
            <p className="text-[11px] text-slate-400">Control Plane</p>
          </div>
        </div>

        {/* Server & Node Status */}
        <div className="mx-4 mt-4 rounded-xl border border-slate-800 bg-slate-900/60 p-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="flex items-center gap-1.5 text-slate-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
              </span>
              Layanan Normal
            </span>
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-300">v1.0</span>
          </div>
          <p className="mt-1 text-[10px] text-slate-400 truncate font-mono">host: {rootDomain}</p>
        </div>

        {/* Nav Items */}
        <div className="mt-5 px-3">
          <p className="px-3 text-[10px] font-bold uppercase tracking-[.15em] text-slate-400">Menu Kontrol</p>
          <nav className="mt-2 space-y-1">
            {navigation.map(({ id, label, icon: Icon }) => {
              const active = view === id
              return (
                <button
                  key={id}
                  onClick={() => selectView(id)}
                  className={`group flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <Icon size={16} className={active ? 'text-white' : 'text-slate-400 group-hover:text-white'} />
                    <span>{label}</span>
                  </div>
                  {id === 'trials' && (overview?.trial ?? 0) > 0 && (
                    <span className="rounded-full bg-blue-400/20 px-1.5 py-0.5 text-[10px] font-bold text-blue-300">
                      {overview?.trial}
                    </span>
                  )}
                  {id === 'expiring' && (overview?.expiring ?? 0) > 0 && (
                    <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 text-[10px] font-bold text-amber-300">
                      {overview?.expiring}
                    </span>
                  )}
                  {id === 'expired' && (overview?.expired ?? 0) > 0 && (
                    <span className="rounded-full bg-red-400/20 px-1.5 py-0.5 text-[10px] font-bold text-red-300">
                      {overview?.expired}
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </div>

        {/* Impersonation & Global Action Quick Tools */}
        <div className="mt-6 px-3">
          <p className="px-3 text-[10px] font-bold uppercase tracking-[.15em] text-slate-400">Superpower SaaS</p>
          <div className="mt-2 space-y-1">
            <button
              onClick={() => setIsAnnouncementOpen(true)}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-300 hover:bg-slate-800/80 hover:text-white transition"
            >
              <Megaphone size={15} className="text-amber-400" />
              <span>Siaran Pengumuman</span>
              {announcement.active && <span className="ml-auto h-2 w-2 rounded-full bg-amber-400" />}
            </button>
            <button
              onClick={() => setIsAddSchoolOpen(true)}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-300 hover:bg-slate-800/80 hover:text-white transition"
            >
              <Plus size={15} className="text-emerald-400" />
              <span>Tambah Sekolah Baru</span>
            </button>
          </div>
        </div>

        {/* User Card */}
        <div className="mt-auto border-t border-slate-800 p-4">
          <div className="flex items-center justify-between">
            <div className="min-w-0 pr-2">
              <p className="truncate text-xs font-bold text-white">{user?.name || 'Superadmin'}</p>
              <p className="truncate text-[10px] text-slate-400">{user?.email || 'admin@appleedu.id'}</p>
            </div>
            <button
              onClick={() => void signOut()}
              title="Keluar dari sesi"
              className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-red-400 transition"
            >
              <LogOut size={15} />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex min-w-0 flex-col">
        {/* Top Navbar */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <div className="lg:hidden flex items-center gap-2">
              <span className="font-bold text-blue-700">appleEdu</span>
              <span className="text-xs text-slate-400">/</span>
            </div>
            <h1 className="text-sm font-bold text-slate-800">{currentNav.label}</h1>
            <span className="hidden rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 sm:inline-block">
              {rootDomain}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsAddSchoolOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition"
            >
              <Plus size={14} />
              <span className="hidden sm:inline">Daftarkan Sekolah</span>
              <span className="sm:hidden">Tambah</span>
            </button>

            <button
              onClick={() => void load()}
              title="Perbarui Data"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              onClick={() => void signOut()}
              title="Keluar"
              className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 lg:hidden"
            >
              <LogOut size={15} />
            </button>
          </div>
        </header>

        {/* Mobile Horizontal Subnav */}
        <nav className="flex gap-1 overflow-x-auto border-b border-slate-200 bg-white px-3 py-1.5 lg:hidden">
          {navigation.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => selectView(id)}
              className={`shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition ${
                view === id ? 'bg-blue-50 text-blue-700 font-bold' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {/* Global Announcement Alert Banner (if enabled) */}
        {announcement.active && (
          <div className="border-b border-amber-200 bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent px-4 py-2 sm:px-6">
            <div className="flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-amber-900 font-medium">
                <Megaphone size={15} className="shrink-0 text-amber-600" />
                <span className="font-bold underline decoration-amber-400">{announcement.title}:</span>
                <span className="truncate">{announcement.message}</span>
              </div>
              <button
                onClick={() => setIsAnnouncementOpen(true)}
                className="text-[11px] font-semibold text-amber-700 hover:underline shrink-0"
              >
                Ubah Siaran
              </button>
            </div>
          </div>
        )}

        {/* Workspace Body */}
        <div className="mx-auto w-full max-w-[1580px] space-y-5 p-4 sm:p-6">
          {/* Notification Alerts */}
          {error && (
            <div role="alert" className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <div className="flex items-center gap-2">
                <AlertTriangle size={15} className="shrink-0 text-red-600" />
                <span>{error}</span>
              </div>
              <button onClick={() => setError('')} className="text-red-500 hover:text-red-800"><X size={14} /></button>
            </div>
          )}

          {notice && (
            <div role="status" className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              <div className="flex items-center gap-2">
                <Check size={15} className="shrink-0 text-emerald-600" />
                <span>{notice}</span>
              </div>
              <button onClick={() => setNotice('')} className="text-emerald-600 hover:text-emerald-900"><X size={14} /></button>
            </div>
          )}

          {/* New Tenant Temporary Credentials Modal / Banner */}
          {newTenantCredentials && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-xs shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h4 className="font-bold text-blue-900">Kredensial Admin Sekolah Baru Dibuat</h4>
                  <p className="mt-0.5 text-blue-700">
                    Simpan kredensial ini dan serahkan kepada kepala sekolah atau penanggung jawab:
                  </p>
                </div>
                <button
                  onClick={() => setNewTenantCredentials(null)}
                  className="rounded-lg p-1 text-blue-600 hover:bg-blue-100"
                >
                  <X size={15} />
                </button>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <div className="rounded-lg border border-blue-200 bg-white p-2">
                  <p className="text-[10px] text-slate-500">Domain Portal</p>
                  <p className="font-mono font-bold text-slate-800 truncate">{newTenantCredentials.domain}</p>
                </div>
                <div className="rounded-lg border border-blue-200 bg-white p-2">
                  <p className="text-[10px] text-slate-500">Email Admin</p>
                  <p className="font-mono font-bold text-slate-800 truncate">{newTenantCredentials.adminEmail}</p>
                </div>
                <div className="rounded-lg border border-blue-200 bg-white p-2">
                  <p className="text-[10px] text-slate-500">Kata Sandi Sementara</p>
                  <p className="font-mono font-bold text-emerald-700 truncate">{newTenantCredentials.password}</p>
                </div>
              </div>
            </div>
          )}

          {/* View Content */}
          {view === 'overview' && (
            <ExecutiveOverview
              overview={overview}
              loading={loading}
              selectView={selectView}
              tenants={tenants}
              plans={plans}
              onOpenAddSchool={() => setIsAddSchoolOpen(true)}
              onOpenAnnouncement={() => setIsAnnouncementOpen(true)}
              onOpenBillingModal={openBillingModal}
            />
          )}

          {hasSchoolList && (
            <TenantManagementSection
              tenants={tenants}
              meta={tenantMeta}
              plans={plans}
              loading={loading}
              search={tenantSearch}
              status={view === 'trials' ? 'trial' : view === 'expiring' ? 'expiring' : view === 'expired' ? 'expired' : tenantStatus}
              selectedPlan={tenantPlan}
              page={tenantPage}
              setSearch={value => { setTenantSearch(value); setTenantPage(1) }}
              setStatus={value => { setTenantStatus(value); setTenantPage(1) }}
              setPlan={value => { setTenantPlan(value); setTenantPage(1) }}
              setPage={setTenantPage}
              onStatusChange={changeStatus}
              onOpenBillingModal={openBillingModal}
              onRetryProvisioning={retryProvisioning}
              onOpenAddSchool={() => setIsAddSchoolOpen(true)}
              view={view}
            />
          )}

          {view === 'plans' && (
            <PlanManagementSection
              plans={plans}
              loading={loading}
              saving={saving}
              form={planForm}
              editingId={editingPlanId}
              setForm={setPlanForm}
              onSubmit={savePlan}
              onEdit={plan => {
                setEditingPlanId(plan.id)
                setPlanForm(planToForm(plan))
                window.scrollTo({ top: 0, behavior: 'smooth' })
              }}
              onCancelEdit={() => {
                setEditingPlanId(null)
                setPlanForm(emptyPlanForm)
              }}
              onToggle={togglePlan}
            />
          )}
        </div>
      </main>

      {/* Slide-over Drawer: Register New School */}
      {isAddSchoolOpen && (
        <div className="fixed inset-0 z-50 flex bg-slate-950/40 backdrop-blur-sm" onMouseDown={() => setIsAddSchoolOpen(false)}>
          <div
            className="ml-auto flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
            onMouseDown={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">Provisioning Baru</span>
                <h3 className="text-base font-bold text-slate-800">Daftarkan Sekolah Baru</h3>
              </div>
              <button
                onClick={() => setIsAddSchoolOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={registerSchool} className="flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Nama Resmi Sekolah</label>
                <input
                  required
                  maxLength={255}
                  value={schoolForm.name}
                  onChange={e => setSchoolForm(c => ({ ...c, name: e.target.value }))}
                  className={`${inputClass} mt-1`}
                  placeholder="SMK Pratama Mandiri Kreatif"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Subdomain Sistem</label>
                <div className="mt-1 flex rounded-lg shadow-sm">
                  <input
                    required
                    minLength={2}
                    maxLength={50}
                    pattern="[a-z0-9]([a-z0-9-]*[a-z0-9])?"
                    value={schoolForm.subdomain}
                    onChange={e => setSchoolForm(c => ({ ...c, subdomain: e.target.value.toLowerCase() }))}
                    className={`${inputClass} rounded-r-none`}
                    placeholder="pratama"
                  />
                  <span className="inline-flex items-center rounded-r-lg border border-l-0 border-slate-300 bg-slate-50 px-3 text-xs font-mono text-slate-500">
                    .{rootDomain}
                  </span>
                </div>
                <p className="mt-1 text-[11px] text-slate-400">Hanya huruf kecil, angka, dan tanda hubung.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Kode Sekolah (NPSN / Internal)</label>
                <input
                  maxLength={30}
                  value={schoolForm.school_code}
                  onChange={e => setSchoolForm(c => ({ ...c, school_code: e.target.value }))}
                  className={`${inputClass} mt-1`}
                  placeholder="SCH-2026-001"
                />
              </div>

              <div className="border-t border-slate-100 pt-3">
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Akun Administrator Sekolah</p>
                <div className="mt-3 space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Nama Penanggung Jawab</label>
                    <input
                      required
                      maxLength={150}
                      value={schoolForm.admin_name}
                      onChange={e => setSchoolForm(c => ({ ...c, admin_name: e.target.value }))}
                      className={`${inputClass} mt-1`}
                      placeholder="Drs. H. Ahmad Fauzi, M.Pd"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700">Email Administrator</label>
                    <input
                      required
                      type="email"
                      maxLength={255}
                      value={schoolForm.admin_email}
                      onChange={e => setSchoolForm(c => ({ ...c, admin_email: e.target.value }))}
                      className={`${inputClass} mt-1`}
                      placeholder="admin@pratama.sch.id"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-slate-100 pt-3">
                <label className="block text-xs font-semibold text-slate-700">Paket Langganan Awal</label>
                <select
                  required
                  value={schoolForm.plan_id}
                  onChange={e => setSchoolForm(c => ({ ...c, plan_id: e.target.value }))}
                  className={`${inputClass} mt-1`}
                >
                  <option value="" disabled>Pilih Paket</option>
                  {plans.filter(p => p.is_active).map(plan => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name} — {currency(plan.price_yearly)}/thn ({plan.max_students} siswa)
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-slate-400">
                  Secara default sistem memberikan masa trial 14 hari sebelum pembayaran wajib diselesaikan.
                </p>
              </div>

              <div className="pt-4">
                <button
                  type="submit"
                  disabled={saving || loading || !schoolForm.plan_id}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {saving ? 'Memproses Provisioning...' : 'Provisikan Tenant & Database Sekarang'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Edit Tenant Billing & Subscription */}
      {editingBillingTenant && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm" onMouseDown={() => setEditingBillingTenant(null)}>
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
            onMouseDown={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600">Siklus & Billing</span>
                <h3 className="text-sm font-bold text-slate-800">{editingBillingTenant.name}</h3>
              </div>
              <button
                onClick={() => setEditingBillingTenant(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Paket Langganan</label>
                <select
                  value={billingModalForm.planId}
                  onChange={e => setBillingModalForm(c => ({ ...c, planId: e.target.value }))}
                  className={`${inputClass} mt-1`}
                >
                  <option value="">Pilih Paket</option>
                  {plans.filter(p => p.is_active || p.id === editingBillingTenant.plan?.id).map(plan => (
                    <option key={plan.id} value={plan.id}>
                      {plan.name} — {currency(plan.price_yearly)}/thn ({plan.max_students} Siswa)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Tanggal Jatuh Tempo / Akhir Layanan</label>
                <input
                  type="date"
                  value={billingModalForm.endsAt}
                  onChange={e => setBillingModalForm(c => ({ ...c, endsAt: e.target.value }))}
                  className={`${inputClass} mt-1`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Batas Akhir Grace Period (Tenggang)</label>
                <input
                  type="date"
                  value={billingModalForm.graceEndsAt}
                  onChange={e => setBillingModalForm(c => ({ ...c, graceEndsAt: e.target.value }))}
                  className={`${inputClass} mt-1`}
                />
                <p className="mt-1 text-[11px] text-slate-400">
                  Tenant tetap dapat login selama masa tenggang hingga tanggal ini sebelum dibekukan otomatis.
                </p>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setEditingBillingTenant(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void saveBillingFromModal()}
                className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50"
              >
                {saving ? 'Menyimpan...' : 'Simpan Billing'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Global SaaS Announcement */}
      {isAnnouncementOpen && (
        <AnnouncementModal
          current={announcement}
          onClose={() => setIsAnnouncementOpen(false)}
          onSave={saveAnnouncement}
        />
      )}
    </div>
  )
}

/** Executive Overview View */
function ExecutiveOverview({
  overview,
  loading,
  selectView,
  tenants,
  plans,
  onOpenAddSchool,
  onOpenAnnouncement,
  onOpenBillingModal,
}: {
  overview: SuperAdminOverview | null
  loading: boolean
  selectView: (view: PortalView) => void
  tenants: ManagedTenant[]
  plans: SubscriptionPlan[]
  onOpenAddSchool: () => void
  onOpenAnnouncement: () => void
  onOpenBillingModal: (tenant: ManagedTenant) => void
}) {
  const kpis = [
    {
      label: 'Total Sekolah',
      value: String(overview?.tenants ?? 0),
      sub: `${overview?.active ?? 0} aktif · ${overview?.trial ?? 0} trial`,
      icon: Building2,
      view: 'schools' as PortalView,
      color: 'text-blue-600 bg-blue-50',
    },
    {
      label: 'Masa Trial',
      value: String(overview?.trial ?? 0),
      sub: 'Perlu konversi ke aktif',
      icon: Sparkles,
      view: 'trials' as PortalView,
      color: 'text-indigo-600 bg-indigo-50',
    },
    {
      label: 'Renewal ≤ 30 Hari',
      value: String(overview?.expiring ?? 0),
      sub: (overview?.expiring ?? 0) > 0 ? 'Perlu konfirmasi tagihan' : 'Semua aman',
      icon: CalendarClock,
      view: 'expiring' as PortalView,
      color: (overview?.expiring ?? 0) > 0 ? 'text-amber-600 bg-amber-50' : 'text-slate-600 bg-slate-50',
    },
    {
      label: 'Kedaluwarsa / Beku',
      value: String(overview?.suspended ?? 0),
      sub: 'Layanan ditangguhkan',
      icon: AlertTriangle,
      view: 'expired' as PortalView,
      color: (overview?.suspended ?? 0) > 0 ? 'text-red-600 bg-red-50' : 'text-slate-600 bg-slate-50',
    },
    {
      label: 'ARR Kontrak Aktif',
      value: currency(overview?.annual_recurring_revenue ?? 0),
      sub: 'Estimasi nilai tahunan',
      icon: BadgeDollarSign,
      view: 'billing' as PortalView,
      color: 'text-emerald-600 bg-emerald-50',
    },
    {
      label: 'Paket SaaS Aktif',
      value: String(overview?.active_plans ?? 0),
      sub: `${plans.length} total varian paket`,
      icon: CreditCard,
      view: 'plans' as PortalView,
      color: 'text-sky-600 bg-sky-50',
    },
  ]

  return (
    <div className="space-y-5">
      {/* Hero Control Plane Header */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0C1B33] via-[#122A54] to-[#1C458A] p-5 text-white shadow-sm sm:p-6">
        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-blue-500/20 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-300">
                SaaS Control Plane
              </span>
              <span className="text-xs text-blue-200">·</span>
              <span className="text-xs text-blue-200">Satu Pintu Operasional Multi-Tenant</span>
            </div>
            <h2 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
              Dashboard Kontrol SaaS appleEdu
            </h2>
            <p className="mt-1 max-w-2xl text-xs text-blue-100 leading-relaxed">
              Pantau status operasional sekolah, telemetri kuota, jatuh tempo langganan, dan akses langsung ke portal tiap tenant dalam satu tampilan ringkas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onOpenAddSchool}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-blue-900 shadow-sm hover:bg-blue-50 transition"
            >
              <Plus size={15} />
              Daftarkan Sekolah
            </button>
            <button
              onClick={onOpenAnnouncement}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur hover:bg-white/20 transition"
            >
              <Megaphone size={14} />
              Siaran Pengumuman
            </button>
          </div>
        </div>
      </section>

      {/* KPI Grid */}
      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {kpis.map(kpi => {
          const Icon = kpi.icon
          return (
            <button
              key={kpi.label}
              onClick={() => selectView(kpi.view)}
              className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 text-left shadow-xs transition hover:border-blue-300 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className={`grid h-8 w-8 place-items-center rounded-lg ${kpi.color}`}>
                  <Icon size={16} />
                </span>
                <span className="text-[10px] font-semibold text-slate-400 group-hover:text-blue-600 transition">
                  Buka →
                </span>
              </div>
              <div className="mt-3">
                <p className="text-xl font-bold tracking-tight text-slate-800">
                  {loading ? '…' : kpi.value}
                </p>
                <p className="mt-0.5 text-xs font-semibold text-slate-700 truncate">{kpi.label}</p>
                <p className="mt-0.5 text-[10px] text-slate-400 truncate">{kpi.sub}</p>
              </div>
            </button>
          )
        })}
      </section>

      {/* Dual Column: Quick Tenants & Telemetry */}
      <section className="grid gap-5 xl:grid-cols-[1.3fr_0.7fr]">
        {/* Recent Schools with Direct Portal Jump */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Sekolah & Akses Cepat Portal</h3>
              <p className="text-[11px] text-slate-400">Akses langsung ke portal sekolah dan ringkasan kuota.</p>
            </div>
            <button
              onClick={() => selectView('schools')}
              className="text-xs font-bold text-blue-600 hover:underline"
            >
              Lihat Semua ({tenants.length}) →
            </button>
          </div>

          <div className="mt-3 divide-y divide-slate-100">
            {tenants.slice(0, 6).map(tenant => {
              const portalUrl = getTenantPortalUrl(tenant)
              return (
                <div key={tenant.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-xs text-slate-800 truncate">{tenant.name}</p>
                      <StatusBadge value={tenant.status} />
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-500">
                      <span className="font-mono text-slate-600">{tenant.domain || 'tanpa-domain'}</span>
                      <span>·</span>
                      <span className="text-blue-600 font-medium">{tenant.plan?.name ?? 'Paket Kustom'}</span>
                      {tenant.plan?.max_students && (
                        <>
                          <span>·</span>
                          <span>Maks. {tenant.plan.max_students} Siswa</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => onOpenBillingModal(tenant)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50 transition"
                    >
                      Billing
                    </button>
                    <a
                      href={portalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 transition"
                    >
                      <span>Buka Portal</span>
                      <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              )
            })}
            {tenants.length === 0 && (
              <p className="py-6 text-center text-xs text-slate-400">Belum ada sekolah terdaftar.</p>
            )}
          </div>
        </div>

        {/* System Health & Architecture */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
              <Server size={17} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-800">Infrastruktur & Status SaaS</h3>
              <p className="text-[11px] text-slate-400">Telemetri server dan basis data multi-tenant.</p>
            </div>
          </div>

          <div className="mt-4 space-y-2.5 text-xs">
            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
              <span className="flex items-center gap-2 text-slate-600">
                <Globe size={14} className="text-blue-500" />
                Root Domain
              </span>
              <span className="font-mono font-semibold text-slate-800">{overview?.root_domain || 'appleedu.id'}</span>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
              <span className="flex items-center gap-2 text-slate-600">
                <HardDrive size={14} className="text-indigo-500" />
                Multi-Tenant Architecture
              </span>
              <span className="rounded bg-emerald-100/70 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                Database Per Tenant
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
              <span className="flex items-center gap-2 text-slate-600">
                <ShieldCheck size={14} className="text-emerald-500" />
                Wildcard SSL / Let's Encrypt
              </span>
              <span className="rounded bg-emerald-100/70 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                Aktif (*.appleedu.id)
              </span>
            </div>

            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
              <span className="flex items-center gap-2 text-slate-600">
                <Users size={14} className="text-amber-500" />
                Siklus Perlu Perhatian
              </span>
              <span className="font-bold text-amber-700">
                {(overview?.expiring ?? 0) + (overview?.suspended ?? 0)} Sekolah
              </span>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/50 p-3 text-[11px] leading-relaxed text-blue-900">
            <p className="font-semibold">💡 Tips Superadmin:</p>
            <p className="mt-0.5 text-blue-700">
              Gunakan tombol <strong>"Buka Portal"</strong> pada daftar sekolah untuk langsung masuk dan memeriksa aplikasi tenant tanpa perlu memasukkan password berulang kali.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}

/** Unified Tenant Management Section */
function TenantManagementSection({
  tenants,
  meta,
  plans,
  loading,
  search,
  status,
  selectedPlan,
  page,
  setSearch,
  setStatus,
  setPlan,
  setPage,
  onStatusChange,
  onOpenBillingModal,
  onRetryProvisioning,
  onOpenAddSchool,
  view,
}: {
  tenants: ManagedTenant[]
  meta: TenantListMeta | null
  plans: SubscriptionPlan[]
  loading: boolean
  search: string
  status: string
  selectedPlan: string
  page: number
  setSearch: (value: string) => void
  setStatus: (value: string) => void
  setPlan: (value: string) => void
  setPage: (value: number) => void
  onStatusChange: (tenant: ManagedTenant, status: string) => void
  onOpenBillingModal: (tenant: ManagedTenant) => void
  onRetryProvisioning: (tenant: ManagedTenant) => void
  onOpenAddSchool: () => void
  view: PortalView
}) {
  const isDedicatedView = view === 'trials' || view === 'expiring' || view === 'expired'

  const quickFilterTabs = [
    { id: '', label: 'Semua' },
    { id: 'active', label: 'Aktif' },
    { id: 'trial', label: 'Trial' },
    { id: 'expiring', label: 'Renewal Segera' },
    { id: 'expired', label: 'Kedaluwarsa' },
    { id: 'suspended', label: 'Suspended' },
  ]

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
      {/* Section Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-800">
            {view === 'trials'
              ? 'Daftar Sekolah Masa Percobaan (Trial)'
              : view === 'expiring'
              ? 'Sekolah Jatuh Tempo (≤ 30 Hari)'
              : view === 'expired'
              ? 'Sekolah Kedaluwarsa / Suspended'
              : view === 'billing'
              ? 'Billing, Siklus & Kuota Langganan'
              : 'Daftar Sekolah & Subdomain'}
          </h3>
          <p className="text-xs text-slate-400">
            Kelola akses, subdomain, paket, kuota siswa/storage, dan tanggal renewal layanan.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
            Total {meta?.total ?? tenants.length} Sekolah
          </span>
          <button
            onClick={onOpenAddSchool}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition"
          >
            <Plus size={14} />
            <span>Tambah Sekolah</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs Bar (only if on general schools/billing views) */}
      {!isDedicatedView && (
        <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-2">
          {quickFilterTabs.map(tab => {
            const active = status === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setStatus(tab.id)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>
      )}

      {/* Search & Filter Controls */}
      <div className="grid gap-2 sm:grid-cols-[1fr_200px]">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            aria-label="Cari nama, subdomain, kode sekolah"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={`${inputClass} pl-9`}
            placeholder="Cari nama sekolah, subdomain, kode unik..."
          />
        </div>
        <select
          aria-label="Filter berdasarkan paket"
          value={selectedPlan}
          onChange={e => setPlan(e.target.value)}
          className={inputClass}
        >
          <option value="">Semua Paket</option>
          {plans.map(p => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="py-16 text-center text-xs text-slate-400">
          <RefreshCw size={20} className="mx-auto mb-2 animate-spin text-blue-500" />
          Memuat data sekolah dan billing...
        </div>
      ) : tenants.length === 0 ? (
        <div className="rounded-xl bg-slate-50 py-12 text-center text-xs text-slate-500">
          Tidak ada data sekolah yang sesuai dengan filter pencarian.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[980px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="py-2.5 px-3.5">Sekolah & Subdomain</th>
                <th className="py-2.5 px-3.5">Paket & Kuota</th>
                <th className="py-2.5 px-3.5">Masa Berlangganan</th>
                <th className="py-2.5 px-3.5">Status Akses</th>
                <th className="py-2.5 px-3.5 text-right">Aksi Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tenants.map(tenant => {
                const portalUrl = getTenantPortalUrl(tenant)
                const isFailed = tenant.status === 'failed'
                const isProvisioning = tenant.status === 'provisioning'

                return (
                  <tr key={tenant.id} className="hover:bg-slate-50/60 transition">
                    {/* Col 1: School, Domain & Direct Link */}
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-slate-900">{tenant.name}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                        {tenant.school_code && (
                          <span className="rounded bg-slate-100 px-1.5 py-0.2 font-mono text-[10px]">
                            {tenant.school_code}
                          </span>
                        )}
                        <span className="font-mono text-blue-600">{tenant.domain || 'tanpa domain'}</span>
                      </div>
                    </td>

                    {/* Col 2: Plan & Quotas */}
                    <td className="py-3 px-3.5">
                      <div className="font-semibold text-slate-800">
                        {tenant.plan?.name ?? 'Kustom / Tanpa Paket'}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500">
                        {tenant.plan ? (
                          <span>
                            {currency(tenant.plan.price_yearly)}/thn
                            {tenant.plan.max_students ? ` · ${tenant.plan.max_students} Siswa` : ''}
                          </span>
                        ) : (
                          '—'
                        )}
                      </div>
                    </td>

                    {/* Col 3: Subscription Period */}
                    <td className="py-3 px-3.5">
                      <div className="flex items-center gap-1.5">
                        <StatusBadge value={tenant.billing_status} />
                        <span className="text-[11px] text-slate-600">
                          {tenant.subscription?.ends_at ? `s/d ${tenant.subscription.ends_at}` : 'Tanpa batas'}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] text-slate-400">
                        Mulai: {tenant.subscription?.starts_at || '—'}
                      </div>
                    </td>

                    {/* Col 4: Status Selector */}
                    <td className="py-3 px-3.5">
                      <select
                        aria-label={`Ubah status ${tenant.name}`}
                        disabled={isFailed || isProvisioning}
                        value={tenant.status}
                        onChange={e => onStatusChange(tenant, e.target.value)}
                        className={`min-h-8 rounded-lg border px-2 text-xs font-semibold outline-none transition ${
                          tenant.status === 'active'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                            : tenant.status === 'trial'
                            ? 'border-blue-200 bg-blue-50 text-blue-800'
                            : tenant.status === 'grace_period'
                            ? 'border-amber-200 bg-amber-50 text-amber-800'
                            : 'border-red-200 bg-red-50 text-red-800'
                        }`}
                      >
                        {statusOptions.map(opt => (
                          <option key={opt} value={opt}>
                            {opt === 'grace_period' ? 'Tenggang (Grace)' : opt.toUpperCase()}
                          </option>
                        ))}
                        {(isFailed || isProvisioning) && (
                          <option value={tenant.status}>{tenant.status.toUpperCase()}</option>
                        )}
                      </select>
                    </td>

                    {/* Col 5: Actions */}
                    <td className="py-3 px-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => onOpenBillingModal(tenant)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                        >
                          Kelola Billing
                        </button>

                        <a
                          href={portalUrl}
                          target="_blank"
                          rel="noreferrer"
                          title="Buka portal sekolah (Impersonation)"
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition"
                        >
                          <span>Buka Portal</span>
                          <ExternalLink size={11} />
                        </a>

                        {isFailed && (
                          <button
                            onClick={() => onRetryProvisioning(tenant)}
                            title="Provisikan Ulang"
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100 transition"
                          >
                            <RefreshCw size={11} />
                            <span>Retry</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {meta && meta.last_page > 1 && (
        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-xs text-slate-500">
          <span>
            Halaman {meta.current_page} dari {meta.last_page} ({meta.total} sekolah)
          </span>
          <div className="flex gap-1.5">
            <button
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold disabled:opacity-40 hover:bg-slate-50"
            >
              <ChevronLeft size={13} />
              Sebelumnya
            </button>
            <button
              disabled={page >= meta.last_page}
              onClick={() => setPage(page + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold disabled:opacity-40 hover:bg-slate-50"
            >
              Berikutnya
              <ChevronRight size={13} />
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

/** Plan Management Section */
function PlanManagementSection({
  plans,
  loading,
  saving,
  form,
  editingId,
  setForm,
  onSubmit,
  onEdit,
  onCancelEdit,
  onToggle,
}: {
  plans: SubscriptionPlan[]
  loading: boolean
  saving: boolean
  form: PlanForm
  editingId: number | null
  setForm: (value: PlanForm) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onEdit: (plan: SubscriptionPlan) => void
  onCancelEdit: () => void
  onToggle: (plan: SubscriptionPlan) => void
}) {
  return (
    <div className="grid gap-5 xl:grid-cols-[380px_1fr]">
      {/* Plan Form */}
      <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center gap-2.5 border-b border-slate-100 pb-3">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-blue-600">
            <SlidersHorizontal size={16} />
          </span>
          <div>
            <h3 className="text-sm font-bold text-slate-800">{editingId ? 'Edit Paket Langganan' : 'Buat Paket Kustom'}</h3>
            <p className="text-[11px] text-slate-400">Atur batasan kuota dan penetapan harga SaaS.</p>
          </div>
        </div>

        <form onSubmit={onSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-slate-700">Kode Unik Paket</label>
            <input
              required
              maxLength={50}
              pattern="[A-Za-z0-9_-]+"
              value={form.code}
              onChange={e => setForm({ ...form, code: e.target.value })}
              className={`${inputClass} mt-1`}
              placeholder="enterprise-pro"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Nama Tampilan Paket</label>
            <input
              required
              maxLength={100}
              value={form.name}
              onChange={e => setForm({ ...form, name: e.target.value })}
              className={`${inputClass} mt-1`}
              placeholder="Enterprise Plus"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Maks. Siswa</label>
              <input
                required
                type="number"
                min="1"
                value={form.max_students}
                onChange={e => setForm({ ...form, max_students: e.target.value })}
                className={`${inputClass} mt-1`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Storage (GB)</label>
              <input
                required
                type="number"
                min="1"
                value={form.max_storage_gb}
                onChange={e => setForm({ ...form, max_storage_gb: e.target.value })}
                className={`${inputClass} mt-1`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Maks. Ujian CBT Bersamaan</label>
            <input
              required
              type="number"
              min="1"
              value={form.max_concurrent_cbt}
              onChange={e => setForm({ ...form, max_concurrent_cbt: e.target.value })}
              className={`${inputClass} mt-1`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Harga per Tahun (IDR)</label>
            <input
              required
              type="number"
              min="0"
              step="1000"
              value={form.price_yearly}
              onChange={e => setForm({ ...form, price_yearly: e.target.value })}
              className={`${inputClass} mt-1`}
              placeholder="15000000"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Fitur (pisahkan dengan koma)</label>
            <input
              value={form.features}
              onChange={e => setForm({ ...form, features: e.target.value })}
              className={`${inputClass} mt-1`}
              placeholder="attendance, cbt, gradebook, custom_domain"
            />
          </div>

          <div className="pt-2 flex gap-2">
            <button
              disabled={saving || loading}
              className="flex-1 rounded-xl bg-blue-600 py-2 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 transition"
            >
              {saving ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Buat Paket'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={onCancelEdit}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
            )}
          </div>
        </form>
      </section>

      {/* Catalog Grid */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-base font-bold text-slate-800">Katalog Paket Langganan</h3>
            <p className="text-xs text-slate-400">Paket yang tersedia untuk dipilih oleh sekolah baru.</p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">
            {plans.length} Varian Paket
          </span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Memuat katalog paket...</div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {plans.map(plan => (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                  plan.is_active ? 'border-slate-200 bg-white shadow-xs' : 'border-slate-200 bg-slate-50/70 opacity-70'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <h4 className="text-sm font-bold text-slate-800">{plan.name}</h4>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                            plan.is_active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {plan.is_active ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] font-mono text-slate-400">
                        {plan.code} · dipakai {plan.subscriptions_count} sekolah
                      </p>
                    </div>
                    <span className="text-xs font-bold text-blue-700 whitespace-nowrap">
                      {currency(plan.price_yearly)}/thn
                    </span>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-lg bg-slate-50 p-2 text-center">
                    <div>
                      <p className="text-xs font-bold text-slate-800">{plan.max_students.toLocaleString('id-ID')}</p>
                      <p className="text-[10px] text-slate-400">Siswa</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-800">{plan.max_storage_gb} GB</p>
                      <p className="text-[10px] text-slate-400">Storage</p>
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-800">{plan.max_concurrent_cbt.toLocaleString('id-ID')}</p>
                      <p className="text-[10px] text-slate-400">CBT Concurrent</p>
                    </div>
                  </div>

                  <p className="mt-2.5 min-h-6 border-t border-slate-100 pt-2 text-[11px] text-slate-500">
                    {plan.features?.join(' · ') || 'Paket Fitur Standar'}
                  </p>
                </div>

                <div className="mt-3 flex gap-2 border-t border-slate-100 pt-3">
                  <button
                    onClick={() => onEdit(plan)}
                    className="flex-1 rounded-lg border border-slate-200 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    Ubah Paket
                  </button>
                  <button
                    onClick={() => onToggle(plan)}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                  >
                    {plan.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

/** Global Announcement Modal */
function AnnouncementModal({
  current,
  onClose,
  onSave,
}: {
  current: AnnouncementConfig
  onClose: () => void
  onSave: (config: AnnouncementConfig) => void
}) {
  const [active, setActive] = useState(current.active)
  const [title, setTitle] = useState(current.title)
  const [message, setMessage] = useState(current.message)
  const [level, setLevel] = useState<'info' | 'warning' | 'maintenance'>(current.level)

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl"
        onMouseDown={e => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-50 text-amber-600">
              <Megaphone size={16} />
            </span>
            <div>
              <h3 className="text-sm font-bold text-slate-800">Siaran Pengumuman SaaS</h3>
              <p className="text-[11px] text-slate-400">Tampilkan banner pengumuman serentak di seluruh portal sekolah.</p>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
            <X size={16} />
          </button>
        </div>

        <div className="mt-4 space-y-3.5">
          <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
            <div>
              <p className="text-xs font-bold text-slate-800">Status Banner Siaran</p>
              <p className="text-[11px] text-slate-400">Aktifkan untuk memunculkan banner di header dashboard.</p>
            </div>
            <label className="relative inline-flex cursor-pointer items-center">
              <input
                type="checkbox"
                checked={active}
                onChange={e => setActive(e.target.checked)}
                className="peer sr-only"
              />
              <div className="peer h-6 w-11 rounded-full bg-slate-200 peer-checked:bg-blue-600 peer-checked:after:translate-x-full peer-checked:after:border-white after:absolute after:top-[2px] after:left-[2px] after:h-5 after:w-5 after:rounded-full after:border after:border-slate-300 after:bg-white after:transition-all"></div>
            </label>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Tipe Pengumuman</label>
            <div className="mt-1 grid grid-cols-3 gap-2">
              {[
                { id: 'info', label: 'Informasi Umum' },
                { id: 'warning', label: 'Perhatian' },
                { id: 'maintenance', label: 'Pemeliharaan' },
              ].map(opt => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLevel(opt.id as any)}
                  className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                    level === opt.id
                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Judul Pengumuman</label>
            <input
              value={title}
              onChange={e => setTitle(e.target.value)}
              className={`${inputClass} mt-1`}
              placeholder="Pemeliharaan Terjadwal"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">Isi Pesan Pengumuman</label>
            <textarea
              rows={3}
              value={message}
              onChange={e => setMessage(e.target.value)}
              className="w-full rounded-lg border border-slate-300 p-2.5 text-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              placeholder="Sistem akan melakukan pembaharuan rutin pada hari Sabtu pukul 23:00 - 01:00 WIB..."
            />
          </div>

          {/* Live Preview */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">Live Preview:</p>
            <div className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
              <Megaphone size={14} className="shrink-0 text-amber-600" />
              <span className="font-bold">{title || 'Judul'}:</span>
              <span className="truncate">{message || 'Pesan pengumuman...'}</span>
            </div>
          </div>
        </div>

        <div className="mt-5 flex justify-end gap-2 border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => onSave({ active, title, message, level })}
            className="rounded-lg bg-blue-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition"
          >
            Simpan & Publikasikan
          </button>
        </div>
      </div>
    </div>
  )
}

function StatusBadge({ value }: { value: string }) {
  const alert = ['suspended', 'expired', 'terminated', 'inactive', 'failed'].includes(value)
  const warning = ['trial', 'grace_period', 'expiring'].includes(value)
  const label = value === 'grace_period' ? 'Tenggang' : value.replaceAll('_', ' ')

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
        alert
          ? 'bg-red-50 text-red-700 border border-red-200'
          : warning
          ? 'bg-amber-50 text-amber-800 border border-amber-200'
          : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
      }`}
    >
      {label}
    </span>
  )
}
