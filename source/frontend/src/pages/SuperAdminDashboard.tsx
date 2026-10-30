import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import {
  Activity, AlertCircle, BadgeDollarSign, Bell, Building2, CalendarClock,
  Check, ChevronLeft, ChevronRight, Clock, CreditCard, Edit3, ExternalLink,
  FileSignature, FileText, KeyRound, LayoutDashboard, LogOut, Plus, RefreshCw, Search,
  Settings, ShieldCheck, SlidersHorizontal, Sparkles, Trash2, Users, X, XCircle,
} from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '@/features/auth/AuthContext'
import {
  superAdminApi, type ManagedTenant, type PlanPayload,
  type SubscriptionPlan, type SuperAdminOverview, type TenantListMeta,
} from '@/features/superadmin/api'
import { InvoiceModal } from '@/features/superadmin/InvoiceModal'
import { InvoiceSettingsView } from '@/features/superadmin/InvoiceSettingsView'
import { NotificationCenter } from '@/features/superadmin/NotificationCenter'
import { SuperAdminSettingsView } from '@/features/superadmin/SuperAdminSettingsView'
import { getAppBrandingSettings, type AppBrandingSettings } from '@/features/superadmin/appBrandingSettings'

type PortalView = 'overview' | 'schools' | 'trials' | 'expiring' | 'expired' | 'billing' | 'invoice-settings' | 'plans' | 'account-settings'
type PlanForm = {
  code: string
  name: string
  max_students: string
  max_storage_gb: string
  max_concurrent_cbt: string
  price_yearly: string
  features: string
}

const navigation: { id: PortalView; label: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Ringkasan', icon: LayoutDashboard },
  { id: 'schools', label: 'Sekolah & Subdomain', icon: Building2 },
  { id: 'trials', label: 'Masa Trial', icon: Clock },
  { id: 'expiring', label: 'Akan Kedaluwarsa', icon: AlertCircle },
  { id: 'expired', label: 'Kedaluwarsa', icon: XCircle },
  { id: 'billing', label: 'Billing & Keuangan', icon: CreditCard },
  { id: 'invoice-settings', label: 'Pengaturan Invoice', icon: FileSignature },
  { id: 'plans', label: 'Paket Kustom', icon: SlidersHorizontal },
  { id: 'account-settings', label: 'Setting Akun & Sistem', icon: Settings },
]

const sectionHeaderByView: Record<
  Extract<PortalView, 'schools' | 'trials' | 'expiring' | 'expired' | 'billing'>,
  { title: string; subtitle: string }
> = {
  schools: {
    title: 'Daftar Sekolah & Subdomain',
    subtitle: 'Mengelola seluruh tenant aktif, trial, dan suspended di platform.',
  },
  trials: {
    title: 'Sekolah Dalam Masa Trial',
    subtitle: 'Daftar sekolah yang saat ini sedang dalam periode evaluasi atau uji coba gratis.',
  },
  expiring: {
    title: 'Sekolah Akan Kedaluwarsa',
    subtitle: 'Sekolah yang masa aktifnya segera berakhir dan perlu tindak lanjut perpanjangan atau invoice renewal.',
  },
  expired: {
    title: 'Sekolah Kedaluwarsa',
    subtitle: 'Sekolah dengan masa aktif langganan atau grace period yang telah habis.',
  },
  billing: {
    title: 'Billing, Langganan & Kuitansi',
    subtitle: 'Kelola status langganan, masa aktif, dan cetak kuitansi / invoice tagihan resmi.',
  },
}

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

const inputClass = 'min-h-10 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 placeholder:text-slate-400'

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

export default function SuperAdminDashboard() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const { user, logout } = useAuth()
  const viewParam = searchParams.get('view') as PortalView | null
  const view: PortalView = navigation.some(item => item.id === viewParam) ? viewParam! : 'overview'

  const [overview, setOverview] = useState<SuperAdminOverview | null>(null)
  const [plans, setPlans] = useState<SubscriptionPlan[]>([])
  const [tenants, setTenants] = useState<ManagedTenant[]>([])
  const [allTenants, setAllTenants] = useState<ManagedTenant[]>([])
  const [tenantMeta, setTenantMeta] = useState<TenantListMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [branding, setBranding] = useState<AppBrandingSettings>(() => getAppBrandingSettings())

  useEffect(() => {
    function handleBrandingUpdate() {
      setBranding(getAppBrandingSettings())
    }
    window.addEventListener('appleedu_branding_updated', handleBrandingUpdate)
    return () => window.removeEventListener('appleedu_branding_updated', handleBrandingUpdate)
  }, [])

  // Modals state
  const [showRegisterModal, setShowRegisterModal] = useState(false)
  const [detailTenant, setDetailTenant] = useState<ManagedTenant | null>(null)
  const [editingTenant, setEditingTenant] = useState<ManagedTenant | null>(null)
  const [deletingTenant, setDeletingTenant] = useState<ManagedTenant | null>(null)
  const [invoiceTenant, setInvoiceTenant] = useState<ManagedTenant | null>(null)
  const [deleteConfirmText, setDeleteConfirmText] = useState('')

  // Edit Tenant Form State
  const [editPlanId, setEditPlanId] = useState('')
  const [editStatus, setEditStatus] = useState('')
  const [editEndsAt, setEditEndsAt] = useState('')
  const [editGraceEndsAt, setEditGraceEndsAt] = useState('')

  // Registration Form State
  const [schoolForm, setSchoolForm] = useState({
    name: '',
    subdomain: '',
    school_code: '',
    admin_name: '',
    admin_email: '',
    admin_username: '',
    admin_password: '',
    admin_password_confirmation: '',
    plan_id: '',
  })

  // Reset Password Modal
  const [resetTenant, setResetTenant] = useState<ManagedTenant | null>(null)
  const [resetPassword, setResetPassword] = useState('')
  const [resetPasswordConfirmation, setResetPasswordConfirmation] = useState('')
  const [resetError, setResetError] = useState('')

  // Filters & Pagination
  const [tenantSearch, setTenantSearch] = useState('')
  const [tenantStatus, setTenantStatus] = useState('')
  const [tenantPlan, setTenantPlan] = useState('')
  const [tenantPage, setTenantPage] = useState(1)

  // Plan Management Form
  const [planForm, setPlanForm] = useState<PlanForm>(emptyPlanForm)
  const [editingPlanId, setEditingPlanId] = useState<number | null>(null)

  async function loadOverviewAndPlans() {
    const [overviewResponse, plansResponse, allTenantsResponse] = await Promise.all([
      superAdminApi.overview(),
      superAdminApi.plans(),
      superAdminApi.tenants({ page: 1 }).catch(() => ({ data: [] as ManagedTenant[] })),
    ])
    setOverview(overviewResponse.data)
    setPlans(plansResponse.data)
    if ('data' in allTenantsResponse && Array.isArray(allTenantsResponse.data)) {
      setAllTenants(allTenantsResponse.data)
    }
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
        admin_username: schoolForm.admin_username.trim().toLowerCase(),
        admin_password: schoolForm.admin_password,
        admin_password_confirmation: schoolForm.admin_password_confirmation,
        plan_id: Number(schoolForm.plan_id),
      })
      setNotice(`${response.data.name} berhasil diprovisikan di ${response.data.domain}. Username admin: ${response.data.admin_username}; email: ${response.data.admin_email}.`)
      setSchoolForm(current => ({
        ...current,
        name: '',
        subdomain: '',
        school_code: '',
        admin_name: '',
        admin_email: '',
        admin_username: '',
        admin_password: '',
        admin_password_confirmation: '',
      }))
      setShowRegisterModal(false)
      await Promise.all([loadOverviewAndPlans(), loadTenants(1)])
      setTenantPage(1)
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  function openEditModal(tenant: ManagedTenant) {
    setEditingTenant(tenant)
    setEditPlanId(String(tenant.plan?.id ?? ''))
    setEditStatus(tenant.status)
    setEditEndsAt(tenant.subscription?.ends_at ?? '')
    setEditGraceEndsAt(tenant.subscription?.grace_period_ends_at ?? '')
  }

  async function handleSaveEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingTenant) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await superAdminApi.updateTenant(editingTenant.id, {
        status: editStatus || undefined,
        plan_id: editPlanId ? Number(editPlanId) : undefined,
        ends_at: editEndsAt || undefined,
        grace_period_ends_at: editGraceEndsAt || undefined,
      })
      setNotice(`Data tenant & billing "${editingTenant.name}" berhasil diperbarui.`)
      setEditingTenant(null)
      await Promise.all([loadOverviewAndPlans(), loadTenants()])
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  async function handleDeleteConfirm() {
    if (!deletingTenant) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      await superAdminApi.deleteTenant(deletingTenant.id, deleteConfirmText.trim())
      setNotice(`Tenant "${deletingTenant.name}" berhasil dihapus secara permanen.`)
      setDeletingTenant(null)
      setDeleteConfirmText('')
      await Promise.all([loadOverviewAndPlans(), loadTenants()])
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
      setNotice(`${response.data.name} berhasil diprovisikan ulang. Username admin: ${response.data.admin_username}`)
      await Promise.all([loadOverviewAndPlans(), loadTenants()])
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  async function resetTenantAdminPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!resetTenant) return
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await superAdminApi.resetTenantAdminPassword(
        resetTenant.id,
        resetPassword,
        resetPasswordConfirmation,
      )
      setNotice(response.message)
      setResetTenant(null)
      setResetPassword('')
      setResetPasswordConfirmation('')
      setResetError('')
      await Promise.all([loadOverviewAndPlans(), loadTenants()])
    } catch (cause) {
      setResetError(errorMessage(cause))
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
        setNotice('Paket kustom berhasil dibuat dan siap dipilih untuk sekolah baru.')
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

  const rootDomain = overview?.root_domain || 'appleedu.id'
  const currentNav = navigation.find(item => item.id === view)!
  const hasSchoolList = view === 'schools' || view === 'trials' || view === 'expiring' || view === 'expired' || view === 'billing'

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-slate-900 lg:grid lg:grid-cols-[260px_1fr]">
      {/* Sidebar */}
      <aside className="hidden border-r border-slate-200 bg-white p-5 lg:flex lg:flex-col lg:justify-between">
        <div>
          {/* Brand Logo & Name */}
          <div className="flex items-center gap-3 px-2 py-1">
            {branding.logoType === 'custom' && branding.customLogoUrl ? (
              <img
                src={branding.customLogoUrl}
                alt="Logo"
                className="h-10 w-10 object-contain rounded-xl shadow-sm"
              />
            ) : (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white font-black text-sm tracking-tight shadow-sm shadow-blue-200">
                {branding.badgeText || 'ae'}
              </div>
            )}
            <div>
              <p className="text-[17px] font-bold tracking-tight text-slate-950">{branding.appName || 'appleEdu'}</p>
              <p className="text-[10px] font-bold tracking-wider text-slate-400">{branding.appSubtitle || 'CONTROL PLANE'}</p>
            </div>
          </div>

          {/* Section Heading */}
          <p className="mt-8 px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
            PLATFORM MANAGEMENT
          </p>

          {/* Navigation Menu */}
          <nav className="mt-2.5 space-y-1">
            {navigation.map(({ id, label, icon: Icon }) => {
              const active = view === id
              return (
                <button
                  key={id}
                  onClick={() => selectView(id)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? 'bg-blue-50 font-semibold text-blue-600'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon size={18} className={active ? 'text-blue-600' : 'text-slate-400'} />
                  {label}
                </button>
              )
            })}
          </nav>
        </div>

        {/* User Card & Logout */}
        <div className="border-t border-slate-100 pt-4">
          <div
            onClick={() => selectView('account-settings')}
            className="flex items-center gap-3 px-2 py-1.5 rounded-xl cursor-pointer hover:bg-slate-50 transition group"
            title="Buka Pengaturan Akun & Sistem"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl overflow-hidden bg-blue-50 text-xs font-bold text-blue-700 border border-slate-200/60 shadow-sm">
              {branding.logoType === 'custom' && branding.customLogoUrl ? (
                <img
                  src={branding.customLogoUrl}
                  alt="Logo"
                  className="h-full w-full object-contain p-0.5"
                />
              ) : (
                <span>{branding.badgeText || 'ae'}</span>
              )}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-slate-900 group-hover:text-blue-600 transition" title={branding.appName || 'appleEdu'}>
                {branding.appName || 'appleEdu'}
              </p>
              <p className="truncate text-xs font-medium text-slate-500" title={branding.companyName || 'PT. APPLEWIFI SELALU LANCAR'}>
                {branding.companyName || 'PT. APPLEWIFI SELALU LANCAR'}
              </p>
            </div>
            <Settings size={15} className="text-slate-400 group-hover:text-blue-600 transition shrink-0" />
          </div>
          <button
            onClick={() => void signOut()}
            className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white py-2 px-3 text-xs font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 hover:text-red-600"
          >
            <LogOut size={14} />
            Keluar Sesi
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="min-w-0">
        {/* Top Header */}
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 px-6 py-4 backdrop-blur sm:px-8">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-600">CENTRAL DASHBOARD</p>
            <h1 className="mt-0.5 text-lg font-bold tracking-tight text-slate-900 sm:text-xl">{currentNav.label}</h1>
          </div>
          <div className="flex items-center gap-2.5">
            <NotificationCenter
              overview={overview}
              tenants={allTenants.length > 0 ? allTenants : tenants}
              onSelectView={selectView}
              onOpenEditTenant={openEditModal}
              onOpenInvoiceTenant={setInvoiceTenant}
              onOpenDetailTenant={setDetailTenant}
            />
            <button
              onClick={() => void load()}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 active:scale-[0.98]"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin text-blue-600' : ''} />
              Segarkan
            </button>
            <button
              onClick={() => void signOut()}
              className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden"
              aria-label="Keluar Sesi"
            >
              <LogOut size={17} />
            </button>
          </div>
        </header>

        {/* Mobile Navigation */}
        <nav aria-label="Menu superadmin" className="flex gap-1.5 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 lg:hidden">
          {navigation.map(({ id, label }) => (
            <button
              key={id}
              onClick={() => selectView(id)}
              aria-current={view === id ? 'page' : undefined}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                view === id ? 'bg-blue-50 text-blue-600' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {/* Page Inner Container */}
        <div className="mx-auto max-w-[1500px] space-y-6 p-5 sm:p-8">
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-700">{error}</p>}
          {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-700">{notice}</p>}

          {view === 'overview' && (
            <OverviewView overview={overview} loading={loading} selectView={selectView} tenants={tenants} plans={plans} />
          )}

          {hasSchoolList && (
            <div className="space-y-4">
              {/* Search & Filter Bar */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    aria-label="Cari sekolah"
                    value={tenantSearch}
                    onChange={event => { setTenantSearch(event.target.value); setTenantPage(1) }}
                    className="min-h-11 w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-4 text-sm text-slate-800 placeholder-slate-400 shadow-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                    placeholder="Cari nama sekolah, subdomain, admin email..."
                  />
                </div>
                <select
                  aria-label="Filter paket sekolah"
                  value={tenantPlan}
                  onChange={event => { setTenantPlan(event.target.value); setTenantPage(1) }}
                  className="min-h-11 rounded-xl border border-slate-200 bg-white py-2.5 px-4 text-sm font-medium text-slate-700 shadow-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Semua Paket</option>
                  {plans.map(plan => (
                    <option key={plan.id} value={plan.id}>{plan.name}</option>
                  ))}
                </select>
              </div>

              {/* Main Card: Daftar Sekolah & Subdomain */}
              <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between pb-5 border-b border-slate-100">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      {sectionHeaderByView[view as keyof typeof sectionHeaderByView]?.title ?? 'Daftar Sekolah & Subdomain'}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {sectionHeaderByView[view as keyof typeof sectionHeaderByView]?.subtitle ?? 'Mengelola seluruh tenant aktif, trial, dan suspended di platform.'}
                    </p>
                  </div>
                  <button
                    onClick={() => setShowRegisterModal(true)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 active:scale-[0.98]"
                  >
                    <Plus size={15} />
                    Daftarkan Tenant
                  </button>
                </div>

                {loading ? (
                  <p className="py-14 text-center text-sm text-slate-500">Memuat data sekolah dan subdomain…</p>
                ) : tenants.length === 0 ? (
                  <div className="py-12 text-center">
                    <p className="text-sm text-slate-500">Tidak ada sekolah yang sesuai kriteria pencarian.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto pt-2">
                    <table className="w-full min-w-[760px] text-left">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                          <th className="py-3.5 pr-4 font-semibold">SEKOLAH</th>
                          <th className="py-3.5 pr-4 font-semibold">SUBDOMAIN</th>
                          <th className="py-3.5 pr-4 font-semibold">PAKET</th>
                          <th className="py-3.5 pr-4 font-semibold">STATUS</th>
                          <th className="py-3.5 pr-2 text-right font-semibold">AKSI</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {tenants.map(tenant => {
                          const domainUrl = tenant.domain
                            ? (tenant.domain.endsWith('.localhost') || window.location.hostname.endsWith('localhost')
                              ? `http://${tenant.domain}${window.location.port ? `:${window.location.port}` : ''}`
                              : `https://${tenant.domain}`)
                            : '#'

                          return (
                            <tr key={tenant.id} className="transition hover:bg-slate-50/60">
                              {/* SEKOLAH */}
                              <td className="py-4 pr-4">
                                <p className="text-sm font-semibold text-slate-900">{tenant.name}</p>
                                <p className="mt-0.5 text-xs text-slate-500">
                                  {tenant.initial_admin?.email || tenant.school_code || tenant.id}
                                </p>
                              </td>

                              {/* SUBDOMAIN */}
                              <td className="py-4 pr-4">
                                <a
                                  href={domainUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition hover:text-blue-600 hover:underline"
                                >
                                  {tenant.domain || 'Belum ada subdomain'}
                                  {tenant.domain && <ExternalLink size={12} className="text-slate-400" />}
                                </a>
                              </td>

                              {/* PAKET */}
                              <td className="py-4 pr-4">
                                <PlanBadge name={tenant.plan?.name} />
                              </td>

                              {/* STATUS */}
                              <td className="py-4 pr-4">
                                <TenantStatusBadge status={tenant.status} />
                              </td>

                              {/* AKSI */}
                              <td className="py-4 pr-2 text-right">
                                <div className="inline-flex items-center justify-end gap-2.5 sm:gap-3">
                                  {/* INVOICE: Muncul di Billing, Akan Kedaluwarsa, dan Kedaluwarsa */}
                                  {(view === 'billing' || view === 'expiring' || view === 'expired') && (
                                    <button
                                      onClick={() => setInvoiceTenant(tenant)}
                                      className={`inline-flex items-center gap-1.5 text-xs font-semibold transition ${
                                        view === 'billing' || view === 'expiring'
                                          ? 'rounded-lg bg-emerald-50 text-emerald-700 px-2.5 py-1 border border-emerald-200 hover:bg-emerald-100'
                                          : 'text-emerald-600 hover:text-emerald-800'
                                      }`}
                                      title={view === 'expiring' ? 'Kirim Invoice Perpanjangan' : 'Generate Kuitansi & Invoice'}
                                    >
                                      <FileText size={14} />
                                      {view === 'expiring' ? 'Invoice Perpanjangan' : 'Invoice'}
                                    </button>
                                  )}

                                  {/* DETAIL: Tersedia di semua menu untuk audit metrik penggunaan */}
                                  <button
                                    onClick={() => setDetailTenant(tenant)}
                                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-800 transition"
                                    title="Lihat Detail Metrik & Penggunaan"
                                  >
                                    <Users size={14} />
                                    Detail
                                  </button>

                                  {/* EDIT / AKTIVASI / PERPANJANG: Menyesuaikan tujuan menu */}
                                  <button
                                    onClick={() => openEditModal(tenant)}
                                    className={`inline-flex items-center gap-1.5 text-xs font-semibold transition ${
                                      view === 'trials'
                                        ? 'rounded-lg bg-amber-50 text-amber-700 px-2.5 py-1 border border-amber-200 hover:bg-amber-100'
                                        : view === 'expiring' || view === 'expired'
                                          ? 'rounded-lg bg-blue-50 text-blue-700 px-2.5 py-1 border border-blue-200 hover:bg-blue-100'
                                          : view === 'billing'
                                            ? 'rounded-lg bg-slate-50 text-slate-700 px-2.5 py-1 border border-slate-200 hover:bg-slate-100'
                                            : 'text-slate-600 hover:text-slate-900'
                                    }`}
                                    title={
                                      view === 'trials'
                                        ? 'Aktivasi atau Ubah Status Trial'
                                        : view === 'expiring' || view === 'expired'
                                          ? 'Perpanjang Masa Aktif Langganan'
                                          : view === 'billing'
                                            ? 'Atur Paket & Masa Tagihan'
                                            : 'Edit Tenant'
                                    }
                                  >
                                    {view === 'trials' ? (
                                      <>
                                        <Sparkles size={14} className="text-amber-600" />
                                        <span>Aktivasi / Edit</span>
                                      </>
                                    ) : view === 'expiring' || view === 'expired' ? (
                                      <>
                                        <CalendarClock size={14} className="text-blue-600" />
                                        <span>Perpanjang</span>
                                      </>
                                    ) : view === 'billing' ? (
                                      <>
                                        <Edit3 size={14} />
                                        <span>Atur Paket</span>
                                      </>
                                    ) : (
                                      <>
                                        <Edit3 size={14} />
                                        <span>Edit</span>
                                      </>
                                    )}
                                  </button>

                                  {/* HAPUS: Hanya di Sekolah & Subdomain, Masa Trial, dan Kedaluwarsa. Disembunyikan di Billing dan Akan Kedaluwarsa */}
                                  {(view === 'schools' || view === 'trials' || view === 'expired') && (
                                    <button
                                      onClick={() => { setDeletingTenant(tenant); setDeleteConfirmText('') }}
                                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-500 hover:text-rose-700 transition"
                                      title="Hapus Tenant Permanen"
                                    >
                                      <Trash2 size={14} />
                                      Hapus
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
                {tenantMeta && tenantMeta.last_page > 1 && (
                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                    <span>Halaman {tenantMeta.current_page} dari {tenantMeta.last_page} · Total {tenantMeta.total} sekolah</span>
                    <div className="flex gap-2">
                      <button
                        disabled={tenantPage <= 1}
                        onClick={() => setTenantPage(tenantPage - 1)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold transition hover:bg-slate-50 disabled:opacity-40"
                      >
                        <ChevronLeft size={14} /> Sebelumnya
                      </button>
                      <button
                        disabled={tenantPage >= tenantMeta.last_page}
                        onClick={() => setTenantPage(tenantPage + 1)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 font-semibold transition hover:bg-slate-50 disabled:opacity-40"
                      >
                        Berikutnya <ChevronRight size={14} />
                      </button>
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}

          {view === 'invoice-settings' && (
            <InvoiceSettingsView onSavedNotice={msg => setNotice(msg)} />
          )}

          {view === 'plans' && (
            <PlanManagement
              plans={plans}
              loading={loading}
              saving={saving}
              form={planForm}
              editingId={editingPlanId}
              setForm={setPlanForm}
              onSubmit={savePlan}
              onEdit={plan => { setEditingPlanId(plan.id); setPlanForm(planToForm(plan)); window.scrollTo({ top: 0, behavior: 'smooth' }) }}
              onCancelEdit={() => { setEditingPlanId(null); setPlanForm(emptyPlanForm) }}
              onToggle={togglePlan}
            />
          )}

          {view === 'account-settings' && (
            <SuperAdminSettingsView onSavedNotice={msg => setNotice(msg)} />
          )}
        </div>

        {/* MODAL: Data Based Tenant */}
        {detailTenant && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
            role="presentation"
            onMouseDown={e => { if (e.target === e.currentTarget) setDetailTenant(null) }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="tenant-metrics-title"
              className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h2 id="tenant-metrics-title" className="text-base font-bold text-slate-900">Data Based Tenant</h2>
                  <p className="mt-0.5 text-xs font-medium text-slate-500">
                    {detailTenant.name}
                  </p>
                </div>
                <button
                  onClick={() => setDetailTenant(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
                  aria-label="Tutup modal"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="my-5 rounded-xl border border-blue-100 bg-blue-50/70 p-3.5 text-center text-xs leading-relaxed text-blue-700 font-medium">
                Data metrik di bawah ini dihitung real-time dan menjadi acuan dalam menentukan penyesuaian harga tagihan (billing) pada siklus berikutnya.
              </div>

              <div className="space-y-4">
                {/* Siswa */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">Total Akun Siswa</span>
                    <span className="font-bold text-slate-900">
                      {detailTenant.metrics?.students ?? 0} / {detailTenant.metrics?.max_students ?? 250} User
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-blue-600 transition-all duration-500"
                      style={{
                        width: `${Math.min(100, Math.round(((detailTenant.metrics?.students ?? 0) / (detailTenant.metrics?.max_students || 1)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                {/* Guru */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">Total Akun Guru</span>
                    <span className="font-bold text-slate-900">
                      {detailTenant.metrics?.teachers ?? 0} / {detailTenant.metrics?.max_teachers ?? 25} User
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-emerald-500 transition-all duration-500"
                      style={{
                        width: `${Math.min(100, Math.round(((detailTenant.metrics?.teachers ?? 0) / (detailTenant.metrics?.max_teachers || 1)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>

                {/* CBT */}
                <div>
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">Sesi CBT Aktif / Bln</span>
                    <span className="font-bold text-slate-900">
                      {detailTenant.metrics?.cbt_sessions ?? 0} / {detailTenant.metrics?.max_cbt_sessions ?? 25} Sesi
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-amber-500 transition-all duration-500"
                      style={{
                        width: `${Math.min(100, Math.round(((detailTenant.metrics?.cbt_sessions ?? 0) / (detailTenant.metrics?.max_cbt_sessions || 1)) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-100 pt-4 pb-5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">PAKET SAAT INI</span>
                <PlanBadge name={detailTenant.plan?.name} />
              </div>

              <button
                onClick={() => setDetailTenant(null)}
                className="w-full rounded-xl border border-slate-200 py-2.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
              >
                Tutup Detail
              </button>
            </div>
          </div>
        )}

        {/* MODAL: Daftarkan Tenant */}
        {showRegisterModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
            role="presentation"
            onMouseDown={e => { if (e.target === e.currentTarget) setShowRegisterModal(false) }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="register-tenant-title"
              className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl border border-slate-100"
            >
              <div className="flex items-start justify-between pb-4 border-b border-slate-100">
                <div>
                  <h2 id="register-tenant-title" className="text-base font-bold text-slate-900">Daftarkan Sekolah Baru</h2>
                  <p className="mt-0.5 text-xs text-slate-500">Buat tenant baru, subdomain tersendiri, dan akun admin sekolah.</p>
                </div>
                <button
                  onClick={() => setShowRegisterModal(false)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={registerSchool} className="mt-4 space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Nama Sekolah">
                    <input
                      required
                      maxLength={255}
                      value={schoolForm.name}
                      onChange={event => setSchoolForm(c => ({ ...c, name: event.target.value }))}
                      className={inputClass}
                      placeholder="SMP Negeri 1 Pratama"
                    />
                  </Field>
                  <Field label="Subdomain">
                    <div className="flex">
                      <input
                        required
                        minLength={2}
                        maxLength={50}
                        pattern="[a-z0-9]([a-z0-9-]*[a-z0-9])?"
                        value={schoolForm.subdomain}
                        onChange={event => setSchoolForm(c => ({ ...c, subdomain: event.target.value.toLowerCase() }))}
                        className={`${inputClass} min-w-0 rounded-r-none`}
                        placeholder="smpn1pratama"
                      />
                      <span className="inline-flex items-center rounded-r-xl border border-l-0 border-slate-300 bg-slate-50 px-3 text-xs text-slate-500 font-medium">
                        .{rootDomain}
                      </span>
                    </div>
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Kode Sekolah (Opsional)">
                    <input
                      maxLength={30}
                      value={schoolForm.school_code}
                      onChange={event => setSchoolForm(c => ({ ...c, school_code: event.target.value }))}
                      className={inputClass}
                      placeholder="SMP-001"
                    />
                  </Field>
                  <Field label="Paket Awal">
                    <select
                      required
                      value={schoolForm.plan_id}
                      onChange={event => setSchoolForm(c => ({ ...c, plan_id: event.target.value }))}
                      className={inputClass}
                    >
                      <option value="" disabled>Pilih paket langganan</option>
                      {plans.filter(p => p.is_active).map(plan => (
                        <option key={plan.id} value={plan.id}>
                          {plan.name} — {currency(plan.price_yearly)}/tahun
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>

                <div className="border-t border-slate-100 pt-3">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-3">Akun Administrator Sekolah</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Nama Admin">
                      <input
                        required
                        maxLength={150}
                        value={schoolForm.admin_name}
                        onChange={event => setSchoolForm(c => ({ ...c, admin_name: event.target.value }))}
                        className={inputClass}
                        placeholder="Budi Santoso, S.Pd"
                      />
                    </Field>
                    <Field label="Email Admin">
                      <input
                        required
                        type="email"
                        maxLength={255}
                        value={schoolForm.admin_email}
                        onChange={event => setSchoolForm(c => ({ ...c, admin_email: event.target.value }))}
                        className={inputClass}
                        placeholder="admin@smpn1pratama.sch.id"
                      />
                    </Field>
                  </div>
                  <div className="mt-4">
                    <Field label="Username Admin">
                      <input
                        required
                        maxLength={80}
                        pattern="[A-Za-z0-9_-]+"
                        autoComplete="username"
                        value={schoolForm.admin_username}
                        onChange={event => setSchoolForm(c => ({ ...c, admin_username: event.target.value }))}
                        className={inputClass}
                        placeholder="admin_pratama"
                      />
                    </Field>
                  </div>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <Field label="Password (min. 12 karakter)">
                      <input
                        required
                        type="password"
                        minLength={12}
                        autoComplete="new-password"
                        value={schoolForm.admin_password}
                        onChange={event => setSchoolForm(c => ({ ...c, admin_password: event.target.value }))}
                        className={inputClass}
                      />
                    </Field>
                    <Field label="Konfirmasi Password">
                      <input
                        required
                        type="password"
                        minLength={12}
                        autoComplete="new-password"
                        value={schoolForm.admin_password_confirmation}
                        onChange={event => setSchoolForm(c => ({ ...c, admin_password_confirmation: event.target.value }))}
                        className={inputClass}
                      />
                    </Field>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setShowRegisterModal(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 transition shadow-sm"
                  >
                    {saving ? 'Mendaftarkan…' : 'Daftarkan Tenant'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: Edit Tenant & Billing */}
        {editingTenant && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
            role="presentation"
            onMouseDown={e => { if (e.target === e.currentTarget) setEditingTenant(null) }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="edit-tenant-title"
              className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-slate-100"
            >
              <div className="flex items-start justify-between pb-4 border-b border-slate-100">
                <div>
                  <h2 id="edit-tenant-title" className="text-base font-bold text-slate-900">Edit Tenant & Billing</h2>
                  <p className="mt-0.5 text-xs font-medium text-slate-500">{editingTenant.name}</p>
                </div>
                <button
                  onClick={() => setEditingTenant(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
                <Field label="Status Operasional">
                  <select
                    value={editStatus}
                    onChange={e => setEditStatus(e.target.value)}
                    className={inputClass}
                  >
                    {statusOptions.map(st => (
                      <option key={st} value={st}>{st.replace('_', ' ').toUpperCase()}</option>
                    ))}
                  </select>
                </Field>

                <Field label="Paket Langganan">
                  <select
                    value={editPlanId}
                    onChange={e => setEditPlanId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="">Pilih paket</option>
                    {plans.map(p => (
                      <option key={p.id} value={p.id}>{p.name} — {currency(p.price_yearly)}/thn</option>
                    ))}
                  </select>
                </Field>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Tanggal Akhir Layanan">
                    <input
                      type="date"
                      value={editEndsAt}
                      onChange={e => setEditEndsAt(e.target.value)}
                      className={inputClass}
                    />
                  </Field>
                  <Field label="Akhir Grace Period">
                    <input
                      type="date"
                      value={editGraceEndsAt}
                      onChange={e => setEditGraceEndsAt(e.target.value)}
                      className={inputClass}
                    />
                  </Field>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 mt-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Aksi Administratif Khusus</p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {!['failed', 'provisioning'].includes(editingTenant.status) && (
                      <button
                        type="button"
                        onClick={() => {
                          const target = editingTenant
                          setEditingTenant(null)
                          setResetTenant(target)
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <KeyRound size={13} />
                        Reset Password Admin
                      </button>
                    )}
                    {editingTenant.status === 'failed' && (
                      <button
                        type="button"
                        onClick={() => void retryProvisioning(editingTenant)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                      >
                        <RefreshCw size={13} />
                        Coba Ulang Provisi
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setEditingTenant(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 transition shadow-sm"
                  >
                    {saving ? 'Menyimpan…' : 'Simpan Perubahan'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* MODAL: Konfirmasi Hapus Tenant */}
        {deletingTenant && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
            role="presentation"
            onMouseDown={e => { if (e.target === e.currentTarget) setDeletingTenant(null) }}
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="delete-tenant-title"
              className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100"
            >
              <div className="flex items-center gap-3 text-rose-600">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50">
                  <Trash2 size={20} />
                </div>
                <div>
                  <h2 id="delete-tenant-title" className="text-base font-bold text-slate-900">Hapus Tenant Permanen</h2>
                  <p className="text-xs text-slate-500">{deletingTenant.name}</p>
                </div>
              </div>

              <div className="my-4 rounded-xl border border-rose-100 bg-rose-50/60 p-3.5 text-xs leading-relaxed text-rose-700">
                Tindakan ini akan <strong>menghapus database tenant secara permanen</strong> beserta seluruh data siswa, guru, materi, dan riwayat CBT. Tindakan ini tidak dapat dibatalkan.
              </div>

              <p className="text-xs text-slate-600 mb-2">
                Ketik ID tenant <code className="rounded bg-slate-100 px-1.5 py-0.5 font-bold text-slate-800">{deletingTenant.id}</code> untuk mengonfirmasi:
              </p>
              <input
                value={deleteConfirmText}
                onChange={e => setDeleteConfirmText(e.target.value)}
                placeholder={deletingTenant.id}
                className={inputClass}
              />

              <div className="flex items-center justify-end gap-2.5 pt-5 border-t border-slate-100 mt-4">
                <button
                  type="button"
                  onClick={() => setDeletingTenant(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition"
                >
                  Batal
                </button>
                <button
                  type="button"
                  disabled={saving || deleteConfirmText.trim() !== deletingTenant.id}
                  onClick={() => void handleDeleteConfirm()}
                  className="rounded-xl bg-rose-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-40 disabled:cursor-not-allowed transition shadow-sm"
                >
                  {saving ? 'Menghapus…' : 'Hapus Tenant'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* MODAL: Reset Password Admin Tenant */}
        {resetTenant && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
            role="presentation"
            onMouseDown={event => { if (event.target === event.currentTarget) setResetTenant(null) }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="reset-tenant-password-title"
              className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-100"
            >
              <div className="mb-4 flex items-center gap-3">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-700">
                  <KeyRound size={18} />
                </span>
                <div>
                  <h2 id="reset-tenant-password-title" className="text-base font-bold text-slate-900">Reset password admin</h2>
                  <p className="text-xs text-slate-500">
                    {resetTenant.name} · {resetTenant.initial_admin?.username || resetTenant.initial_admin?.email || 'Akun admin'}
                  </p>
                </div>
              </div>
              <p className="mb-4 text-xs leading-5 text-slate-600">
                Password baru akan langsung berlaku. Berikan kredensial baru kepada admin tenant melalui kanal yang aman.
              </p>
              <form onSubmit={resetTenantAdminPassword} className="space-y-3">
                {resetError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">{resetError}</p>}
                <Field label="Password baru (minimal 12 karakter)">
                  <input
                    required
                    type="password"
                    minLength={12}
                    autoComplete="new-password"
                    value={resetPassword}
                    onChange={event => setResetPassword(event.target.value)}
                    className={inputClass}
                  />
                </Field>
                <Field label="Konfirmasi password baru">
                  <input
                    required
                    type="password"
                    minLength={12}
                    autoComplete="new-password"
                    value={resetPasswordConfirmation}
                    onChange={event => setResetPasswordConfirmation(event.target.value)}
                    className={inputClass}
                  />
                </Field>
                <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 mt-4">
                  <button
                    type="button"
                    onClick={() => setResetTenant(null)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold hover:bg-slate-50"
                  >
                    Batal
                  </button>
                  <button
                    disabled={saving}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50"
                  >
                    {saving ? 'Menyimpan…' : 'Reset password'}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        {/* MODAL: Invoice & Kuitansi Resmi */}
        {invoiceTenant && (
          <InvoiceModal
            tenant={invoiceTenant}
            onClose={() => setInvoiceTenant(null)}
          />
        )}
      </main>
    </div>
  )
}

function PlanBadge({ name }: { name?: string }) {
  const plan = (name || '').toLowerCase()
  if (plan.includes('pro')) {
    return (
      <span className="inline-flex items-center rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700">
        {name || 'Pro'}
      </span>
    )
  }
  if (plan.includes('enterprise')) {
    return (
      <span className="inline-flex items-center rounded-md border border-purple-200 bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-700">
        {name || 'Enterprise'}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">
      {name || 'Starter'}
    </span>
  )
}

function TenantStatusBadge({ status }: { status: string }) {
  const st = (status || '').toLowerCase()
  if (st === 'active') {
    return (
      <span className="inline-flex items-center rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
        Active
      </span>
    )
  }
  if (st === 'trial') {
    return (
      <span className="inline-flex items-center rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700">
        Trial
      </span>
    )
  }
  if (st === 'suspended') {
    return (
      <span className="inline-flex items-center rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-700">
        Suspended
      </span>
    )
  }
  return (
    <span className="inline-flex items-center rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold capitalize text-slate-600">
      {st.replace('_', ' ')}
    </span>
  )
}

function OverviewView({ overview, loading, selectView, tenants, plans }: {
  overview: SuperAdminOverview | null
  loading: boolean
  selectView: (view: PortalView) => void
  tenants: ManagedTenant[]
  plans: SubscriptionPlan[]
}) {
  const metrics: { label: string; value: string; icon: ReactNode; destination: PortalView; helper: string }[] = [
    { label: 'Sekolah terdaftar', value: String(overview?.tenants ?? 0), icon: <Building2 size={20} />, destination: 'schools', helper: 'Lihat seluruh tenant' },
    { label: 'Sekolah aktif', value: String(overview?.active ?? 0), icon: <ShieldCheck size={20} />, destination: 'billing', helper: 'Kelola status & billing' },
    { label: 'Sedang trial', value: String(overview?.trial ?? 0), icon: <Sparkles size={20} />, destination: 'trials', helper: 'Cek masa percobaan' },
    { label: 'Segera kedaluwarsa', value: String(overview?.expiring ?? 0), icon: <CalendarClock size={20} />, destination: 'expiring', helper: 'Jatuh tempo 30 hari' },
    { label: 'Billing kedaluwarsa', value: String(overview?.expired ?? 0), icon: <CalendarClock size={20} />, destination: 'expired', helper: 'Lihat sekolah yang perlu diperpanjang' },
    { label: 'Billing tahunan aktif', value: currency(overview?.annual_recurring_revenue ?? 0), icon: <BadgeDollarSign size={20} />, destination: 'billing', helper: 'Estimasi nilai tahunan' },
    { label: 'Paket aktif', value: String(overview?.active_plans ?? 0), icon: <CreditCard size={20} />, destination: 'plans', helper: 'Kelola paket SaaS' },
  ]

  return (
    <>
      <section className="rounded-2xl bg-gradient-to-r from-[#10264B] via-[#173B76] to-[#1D5CC8] p-6 text-white shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-200">appleEdu platform</p>
            <h3 className="mt-2 max-w-2xl text-2xl font-bold tracking-tight sm:text-3xl">Satu panel untuk seluruh operasional SaaS</h3>
            <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100">Pantau sekolah, renewal, paket, dan status akses sebelum berdampak pada pengguna.</p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => selectView('schools')} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-blue-800 hover:bg-blue-50 transition">
              <Plus size={16} /> Daftarkan sekolah
            </button>
            <button onClick={() => selectView('plans')} className="inline-flex items-center gap-2 rounded-xl border border-white/30 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/10 transition">
              <SlidersHorizontal size={15} /> Paket
            </button>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {metrics.map(metric => (
          <button
            key={metric.label}
            onClick={() => selectView(metric.destination)}
            className="group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md"
          >
            <div className="flex items-start justify-between">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-600">{metric.icon}</span>
              <span className="text-xs font-semibold text-blue-600 group-hover:underline">Buka data →</span>
            </div>
            <p className="mt-5 text-2xl font-bold tracking-tight text-slate-900">{loading ? '…' : metric.value}</p>
            <p className="mt-1 text-sm font-semibold text-slate-800">{metric.label}</p>
            <p className="mt-1 text-xs text-slate-500">{metric.helper}</p>
          </button>
        ))}
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Sekolah terkini</h3>
              <p className="mt-0.5 text-xs text-slate-500">Ringkasan tenant dan tanggal akhir layanan.</p>
            </div>
            <button onClick={() => selectView('schools')} className="text-xs font-bold text-blue-600 hover:underline">
              Semua sekolah →
            </button>
          </div>
          <div className="divide-y divide-slate-100">
            {tenants.slice(0, 5).map(tenant => (
              <div key={tenant.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900">{tenant.name}</p>
                  <p className="mt-0.5 text-xs text-slate-500">{tenant.domain || tenant.id} · {tenant.plan?.name ?? 'Belum ada paket'}</p>
                </div>
                <div className="text-right">
                  <TenantStatusBadge status={tenant.status} />
                  <p className="mt-1 text-[11px] text-slate-500">Berakhir {tenant.subscription?.ends_at ?? '—'}</p>
                </div>
              </div>
            ))}
            {tenants.length === 0 && <p className="py-8 text-center text-xs text-slate-500">Belum ada tenant pada halaman ini.</p>}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-3">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600"><Activity size={18} /></span>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">Kesehatan SaaS</h3>
              <p className="text-xs text-slate-500">Indikator operasional yang perlu dipantau.</p>
            </div>
          </div>
          <div className="space-y-3 text-sm">
            <HealthRow icon={<Users size={16} />} label="Tenant terdaftar" value={String(overview?.tenants ?? 0)} />
            <HealthRow icon={<CalendarClock size={16} />} label="Perlu renewal ≤ 30 hari" value={String(overview?.expiring ?? 0)} alert={Boolean(overview?.expiring)} />
            <HealthRow icon={<CreditCard size={16} />} label="Paket aktif" value={`${plans.filter(plan => plan.is_active).length}`} />
            <HealthRow icon={<ShieldCheck size={16} />} label="Tenant suspended / expired" value={String(overview?.suspended ?? 0)} alert={Boolean(overview?.suspended)} />
          </div>
          <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">
            Nilai billing merupakan estimasi harga tahunan kontrak aktif, bukan penerimaan aktual.
          </p>
        </div>
      </section>
    </>
  )
}

function PlanManagement({ plans, loading, saving, form, editingId, setForm, onSubmit, onEdit, onCancelEdit, onToggle }: {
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
    <div className="grid gap-5 xl:grid-cols-[minmax(300px,.7fr)_minmax(0,1.3fr)]">
      <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-5 flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-600"><SlidersHorizontal size={18} /></span>
          <div>
            <h3 className="font-bold text-slate-900 text-sm">{editingId ? 'Ubah paket' : 'Buat paket kustom'}</h3>
            <p className="text-xs text-slate-500">Atur harga, kuota, dan fitur berlangganan.</p>
          </div>
        </div>
        <form onSubmit={onSubmit} className="space-y-3.5">
          <Field label="Kode paket">
            <input required maxLength={50} pattern="[A-Za-z0-9_-]+" value={form.code} onChange={event => setForm({ ...form, code: event.target.value })} className={inputClass} placeholder="school-plus" />
          </Field>
          <Field label="Nama paket">
            <input required maxLength={100} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} className={inputClass} placeholder="School Plus" />
          </Field>
          <div className="grid grid-cols-2 gap-3.5">
            <Field label="Maks. siswa">
              <input required type="number" min="1" value={form.max_students} onChange={event => setForm({ ...form, max_students: event.target.value })} className={inputClass} />
            </Field>
            <Field label="Penyimpanan (GB)">
              <input required type="number" min="1" value={form.max_storage_gb} onChange={event => setForm({ ...form, max_storage_gb: event.target.value })} className={inputClass} />
            </Field>
          </div>
          <Field label="CBT bersamaan">
            <input required type="number" min="1" value={form.max_concurrent_cbt} onChange={event => setForm({ ...form, max_concurrent_cbt: event.target.value })} className={inputClass} />
          </Field>
          <Field label="Harga per tahun (IDR)">
            <input required type="number" min="0" step="1000" value={form.price_yearly} onChange={event => setForm({ ...form, price_yearly: event.target.value })} className={inputClass} placeholder="12000000" />
          </Field>
          <Field label="Fitur (pisahkan dengan koma)">
            <input value={form.features} onChange={event => setForm({ ...form, features: event.target.value })} className={inputClass} placeholder="attendance, gradebook, custom_domain" />
          </Field>
          <div className="flex gap-2 pt-2">
            <button disabled={saving || loading} className="min-h-10 flex-1 rounded-xl bg-blue-600 px-4 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 transition shadow-sm">
              {saving ? 'Menyimpan…' : editingId ? 'Simpan perubahan' : 'Buat paket'}
            </button>
            {editingId && (
              <button type="button" onClick={onCancelEdit} className="rounded-xl border border-slate-200 px-4 text-xs font-semibold hover:bg-slate-50 transition">
                Batal
              </button>
            )}
          </div>
        </form>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-slate-900 text-sm">Katalog paket</h3>
            <p className="mt-0.5 text-xs text-slate-500">Termasuk paket standar dan kustom.</p>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-600">{plans.length} paket</span>
        </div>
        {loading ? (
          <p className="py-12 text-center text-xs text-slate-500">Memuat paket…</p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {plans.map(plan => (
              <article key={plan.id} className={`rounded-2xl border p-4 transition ${plan.is_active ? 'border-slate-200' : 'border-slate-200 bg-slate-50 opacity-75'}`}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-slate-900 text-sm">{plan.name}</h4>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${plan.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>
                        {plan.is_active ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{plan.code} · dipakai {plan.subscriptions_count} sekolah</p>
                  </div>
                  <span className="whitespace-nowrap text-xs font-bold text-blue-600">{currency(plan.price_yearly)}/thn</span>
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                  <Quota value={plan.max_students.toLocaleString('id-ID')} label="siswa" />
                  <Quota value={`${plan.max_storage_gb} GB`} label="storage" />
                  <Quota value={plan.max_concurrent_cbt.toLocaleString('id-ID')} label="CBT" />
                </div>
                <p className="mt-3 min-h-10 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-500">
                  {plan.features?.join(' · ') || 'Tanpa fitur tambahan'}
                </p>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => onEdit(plan)} className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 transition">
                    Ubah paket
                  </button>
                  <button onClick={() => onToggle(plan)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold hover:bg-slate-50 transition">
                    {plan.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-slate-700">{label}</span>
      {children}
    </label>
  )
}

function HealthRow({ icon, label, value, alert = false }: { icon: ReactNode; label: string; value: string; alert?: boolean }) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5">
      <span className="flex items-center gap-2 text-slate-600">{icon}{label}</span>
      <span className={`font-bold ${alert ? 'text-amber-700' : 'text-slate-900'}`}>{value}</span>
    </div>
  )
}

function Quota({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-2 py-2">
      <p className="text-sm font-bold text-slate-800">{value}</p>
      <p className="mt-0.5 text-[10px] text-slate-500">{label}</p>
    </div>
  )
}
