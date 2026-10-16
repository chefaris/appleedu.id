import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import {
  Activity, BadgeDollarSign, Building2, CalendarClock, Check, ChevronLeft, ChevronRight,
  CreditCard, ExternalLink, Gauge, KeyRound, LogOut, Plus, RefreshCw, Search, ShieldCheck,
  SlidersHorizontal, Sparkles, Trash2, Users,
} from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '@/features/auth/AuthContext'
import { superAdminApi, type ManagedTenant, type PlanPayload, type SubscriptionPlan, type SuperAdminOverview, type TenantListMeta } from '@/features/superadmin/api'

type PortalView = 'overview' | 'schools' | 'trials' | 'expiring' | 'expired' | 'billing' | 'plans'
type TenantDraft = { planId: string; endsAt: string; graceEndsAt: string }
type PlanForm = {
  code: string
  name: string
  max_students: string
  max_storage_gb: string
  max_concurrent_cbt: string
  price_yearly: string
  features: string
}

const navigation: { id: PortalView; label: string; icon: typeof Gauge }[] = [
  { id: 'overview', label: 'Ringkasan', icon: Gauge },
  { id: 'schools', label: 'Sekolah & subdomain', icon: Building2 },
  { id: 'trials', label: 'Masa trial', icon: Sparkles },
  { id: 'expiring', label: 'Akan kedaluwarsa', icon: CalendarClock },
  { id: 'expired', label: 'Kedaluwarsa', icon: CalendarClock },
  { id: 'billing', label: 'Billing & langganan', icon: CreditCard },
  { id: 'plans', label: 'Paket kustom', icon: SlidersHorizontal },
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
const inputClass = 'min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100'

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
  const [tenantMeta, setTenantMeta] = useState<TenantListMeta | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [drafts, setDrafts] = useState<Record<string, TenantDraft>>({})
  const [schoolForm, setSchoolForm] = useState({ name: '', subdomain: '', school_code: '', admin_name: '', admin_email: '', admin_username: '', admin_password: '', admin_password_confirmation: '', plan_id: '' })
  const [resetTenant, setResetTenant] = useState<ManagedTenant | null>(null)
  const [resetPassword, setResetPassword] = useState('')
  const [resetPasswordConfirmation, setResetPasswordConfirmation] = useState('')
  const [resetError, setResetError] = useState('')
  const [tenantSearch, setTenantSearch] = useState('')
  const [tenantStatus, setTenantStatus] = useState('')
  const [tenantPlan, setTenantPlan] = useState('')
  const [tenantPage, setTenantPage] = useState(1)
  const [planForm, setPlanForm] = useState<PlanForm>(emptyPlanForm)
  const [editingPlanId, setEditingPlanId] = useState<number | null>(null)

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
        admin_username: schoolForm.admin_username.trim().toLowerCase(),
        admin_password: schoolForm.admin_password,
        admin_password_confirmation: schoolForm.admin_password_confirmation,
        plan_id: Number(schoolForm.plan_id),
      })
      setNotice(`${response.data.name} berhasil diprovisikan di ${response.data.domain}. Username admin: ${response.data.admin_username}; email: ${response.data.admin_email}. Gunakan password yang ditetapkan pada form pendaftaran.`)
      setSchoolForm(current => ({ ...current, name: '', subdomain: '', school_code: '', admin_name: '', admin_email: '', admin_username: '', admin_password: '', admin_password_confirmation: '' }))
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
      setNotice(`${response.data.name} berhasil diprovisikan ulang. Username admin: ${response.data.admin_username}; email: ${response.data.admin_email}; password awal: ${response.data.initial_password}`)
      await Promise.all([loadOverviewAndPlans(), loadTenants()])
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  async function deleteTenant(tenant: ManagedTenant) {
    const typed = window.prompt(`Hapus permanen "${tenant.name}" beserta seluruh databasenya? Tindakan ini tidak dapat dibatalkan.\n\nKetik ID tenant "${tenant.id}" untuk mengonfirmasi:`)
    if (typed === null) return
    setError('')
    setNotice('')
    try {
      await superAdminApi.deleteTenant(tenant.id, typed.trim())
      setNotice(`${tenant.name} berhasil dihapus.`)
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
      setNotice(`Status ${tenant.name} diperbarui.`)
      await Promise.all([loadOverviewAndPlans(), loadTenants()])
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  async function saveBilling(tenant: ManagedTenant) {
    const draft = drafts[tenant.id] ?? {
      planId: String(tenant.plan?.id ?? ''),
      endsAt: tenant.subscription?.ends_at ?? '',
      graceEndsAt: tenant.subscription?.grace_period_ends_at ?? '',
    }

    if (!draft.planId) {
      setError(`Pilih paket untuk ${tenant.name}.`)
      return
    }

    setError('')
    setNotice('')
    try {
      await superAdminApi.updateTenant(tenant.id, {
        plan_id: Number(draft.planId),
        ends_at: draft.endsAt || undefined,
        grace_period_ends_at: draft.graceEndsAt || undefined,
      })
      setNotice(`Billing ${tenant.name} diperbarui.`)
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
    } catch (cause) {
      setResetError(errorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  function closeResetDialog() {
    setResetTenant(null)
    setResetPassword('')
    setResetPasswordConfirmation('')
    setResetError('')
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
    <div className="min-h-screen bg-[#F4F7FB] text-slate-900 lg:grid lg:grid-cols-[260px_1fr]">
      <aside className="hidden border-r border-slate-200 bg-white p-5 lg:flex lg:flex-col">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-5">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600 text-white"><ShieldCheck size={20} /></div>
          <div><p className="font-bold">appleEdu</p><p className="text-xs text-slate-500">SaaS Control Plane</p></div>
        </div>
        <p className="mt-6 px-3 text-[10px] font-bold uppercase tracking-[.17em] text-slate-400">Platform</p>
        <nav className="mt-2 space-y-1 text-sm">
          {navigation.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => selectView(id)} aria-current={view === id ? 'page' : undefined} className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left font-medium transition ${view === id ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}><Icon size={17} />{label}</button>)}
        </nav>
        <div className="mt-auto rounded-2xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-sm font-semibold">{user?.name}</p>
          <p className="text-xs text-slate-500">Superadmin SaaS</p>
          <button onClick={() => void signOut()} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-red-600"><LogOut size={16} /> Keluar</button>
        </div>
      </aside>

      <main className="min-w-0">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 bg-white/95 px-5 py-4 backdrop-blur sm:px-8">
          <div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-blue-700">Central administration</p><h1 className="mt-1 text-lg font-bold">Portal Superadmin</h1></div>
          <div className="flex items-center gap-2">
            <span className="hidden text-xs font-medium text-slate-500 sm:block">{user?.name}</span>
            <button onClick={() => void load()} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50"><RefreshCw size={15} /> Refresh</button>
            <button onClick={() => void signOut()} className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden" aria-label="Keluar"><LogOut size={17} /></button>
          </div>
        </header>
        <nav aria-label="Menu superadmin" className="flex gap-2 overflow-x-auto border-b border-slate-200 bg-white px-4 py-2 lg:hidden">
          {navigation.map(({ id, label }) => <button key={id} onClick={() => selectView(id)} aria-current={view === id ? 'page' : undefined} className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold ${view === id ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}>{label}</button>)}
        </nav>

        <div className="mx-auto max-w-[1500px] space-y-6 p-5 sm:p-8">
          {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
          {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">{notice}</p>}

          <div className="flex items-start justify-between gap-4">
            <div><p className="text-xs font-semibold text-slate-500">Control plane · {rootDomain}</p><h2 className="mt-1 text-2xl font-bold tracking-tight">{currentNav.label}</h2><p className="mt-1 text-sm text-slate-500">Pengelolaan terpusat untuk tenant, subdomain, paket, dan siklus langganan.</p></div>
            {view !== 'overview' && <button onClick={() => selectView('overview')} className="hidden rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold hover:bg-slate-50 sm:inline-flex">Kembali ke ringkasan</button>}
          </div>

          {view === 'overview' && <OverviewView overview={overview} loading={loading} selectView={selectView} tenants={tenants} plans={plans} />}

          {view === 'schools' && <div className="grid gap-5 xl:grid-cols-[minmax(290px,.68fr)_minmax(0,1.32fr)]">
            <RegisterSchoolForm form={schoolForm} plans={plans} rootDomain={rootDomain} saving={saving} loading={loading} setForm={setSchoolForm} onSubmit={registerSchool} />
            <TenantList tenants={tenants} meta={tenantMeta} plans={plans} drafts={drafts} setDrafts={setDrafts} loading={loading} search={tenantSearch} status={tenantStatus} selectedPlan={tenantPlan} page={tenantPage} setSearch={value => { setTenantSearch(value); setTenantPage(1) }} setStatus={value => { setTenantStatus(value); setTenantPage(1) }} setPlan={value => { setTenantPlan(value); setTenantPage(1) }} setPage={setTenantPage} onStatusChange={changeStatus} onSaveBilling={saveBilling} onRetryProvisioning={retryProvisioning} onDelete={deleteTenant} onResetAdminPassword={tenant => { setResetTenant(tenant); setResetPassword(''); setResetPasswordConfirmation(''); setResetError(''); setError(''); setNotice('') }} />
          </div>}

          {hasSchoolList && view !== 'schools' && <TenantList tenants={tenants} meta={tenantMeta} plans={plans} drafts={drafts} setDrafts={setDrafts} loading={loading} search={tenantSearch} status={view === 'trials' ? 'trial' : view === 'expiring' ? 'expiring' : view === 'expired' ? 'expired' : tenantStatus} selectedPlan={tenantPlan} page={tenantPage} setSearch={value => { setTenantSearch(value); setTenantPage(1) }} setStatus={value => { setTenantStatus(value); setTenantPage(1) }} setPlan={value => { setTenantPlan(value); setTenantPage(1) }} setPage={setTenantPage} onStatusChange={changeStatus} onSaveBilling={saveBilling} onRetryProvisioning={retryProvisioning} onDelete={deleteTenant} onResetAdminPassword={tenant => { setResetTenant(tenant); setResetPassword(''); setResetPasswordConfirmation(''); setResetError(''); setError(''); setNotice('') }} />}

          {view === 'plans' && <PlanManagement plans={plans} loading={loading} saving={saving} form={planForm} editingId={editingPlanId} setForm={setPlanForm} onSubmit={savePlan} onEdit={plan => { setEditingPlanId(plan.id); setPlanForm(planToForm(plan)); window.scrollTo({ top: 0, behavior: 'smooth' }) }} onCancelEdit={() => { setEditingPlanId(null); setPlanForm(emptyPlanForm) }} onToggle={togglePlan} />}
        </div>
        {resetTenant && <div className="fixed inset-0 z-30 grid place-items-center bg-slate-950/40 p-4" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) closeResetDialog() }}>
          <section role="dialog" aria-modal="true" aria-labelledby="reset-tenant-password-title" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-700"><KeyRound size={18} /></span><div><h2 id="reset-tenant-password-title" className="font-bold">Reset password admin</h2><p className="text-xs text-slate-500">{resetTenant.name} · {resetTenant.initial_admin?.username || resetTenant.initial_admin?.email || 'Akun admin tenant'}</p></div></div>
            <p className="mb-4 text-sm leading-5 text-slate-600">Password baru akan langsung berlaku. Berikan kredensial baru kepada admin tenant melalui kanal yang aman.</p>
            <form onSubmit={resetTenantAdminPassword} className="space-y-3">
              {resetError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{resetError}</p>}
              <Field label="Password baru (minimal 12 karakter)"><input required type="password" minLength={12} autoComplete="new-password" value={resetPassword} onChange={event => setResetPassword(event.target.value)} className={inputClass} /></Field>
              <Field label="Konfirmasi password baru"><input required type="password" minLength={12} autoComplete="new-password" value={resetPasswordConfirmation} onChange={event => setResetPasswordConfirmation(event.target.value)} className={inputClass} /></Field>
              <div className="flex justify-end gap-2 pt-2"><button type="button" onClick={closeResetDialog} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold hover:bg-slate-50">Batal</button><button disabled={saving} className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50">{saving ? 'Menyimpan…' : 'Reset password'}</button></div>
            </form>
          </section>
        </div>}
      </main>
    </div>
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
    { label: 'Sekolah terdaftar', value: String(overview?.tenants ?? 0), icon: <Building2 />, destination: 'schools', helper: 'Lihat seluruh tenant' },
    { label: 'Sekolah aktif', value: String(overview?.active ?? 0), icon: <ShieldCheck />, destination: 'billing', helper: 'Kelola status & billing' },
    { label: 'Sedang trial', value: String(overview?.trial ?? 0), icon: <Sparkles />, destination: 'trials', helper: 'Cek masa percobaan' },
    { label: 'Segera kedaluwarsa', value: String(overview?.expiring ?? 0), icon: <CalendarClock />, destination: 'expiring', helper: 'Jatuh tempo 30 hari' },
    { label: 'Billing kedaluwarsa', value: String(overview?.expired ?? 0), icon: <CalendarClock />, destination: 'expired', helper: 'Lihat sekolah yang perlu diperpanjang' },
    { label: 'Billing tahunan aktif', value: currency(overview?.annual_recurring_revenue ?? 0), icon: <BadgeDollarSign />, destination: 'billing', helper: 'Estimasi nilai tahunan' },
    { label: 'Paket aktif', value: String(overview?.active_plans ?? 0), icon: <CreditCard />, destination: 'plans', helper: 'Kelola paket SaaS' },
  ]

  return <>
    <section className="rounded-2xl bg-gradient-to-r from-[#10264B] via-[#173B76] to-[#1D5CC8] p-6 text-white shadow-sm sm:p-8">
      <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
        <div><p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-200">appleEdu platform</p><h3 className="mt-2 max-w-2xl text-2xl font-bold tracking-tight sm:text-3xl">Satu panel untuk seluruh operasional SaaS</h3><p className="mt-2 max-w-xl text-sm leading-6 text-blue-100">Pantau sekolah, renewal, paket, dan status akses sebelum berdampak pada pengguna.</p></div>
        <div className="flex gap-2"><button onClick={() => selectView('schools')} className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-blue-800 hover:bg-blue-50"><Plus size={16} /> Daftarkan sekolah</button><button onClick={() => selectView('plans')} className="inline-flex items-center gap-2 rounded-xl border border-white/30 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"><SlidersHorizontal size={15} /> Paket</button></div>
      </div>
    </section>
    <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {metrics.map(metric => <button key={metric.label} onClick={() => selectView(metric.destination)} className="group rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md">
        <div className="flex items-start justify-between"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700">{metric.icon}</span><span className="text-xs font-semibold text-blue-700 group-hover:underline">Buka data →</span></div>
        <p className="mt-5 text-2xl font-bold tracking-tight">{loading ? '…' : metric.value}</p><p className="mt-1 text-sm font-semibold text-slate-800">{metric.label}</p><p className="mt-1 text-xs text-slate-500">{metric.helper}</p>
      </button>)}
    </section>
    <section className="grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between"><div><h3 className="font-bold">Sekolah terkini</h3><p className="mt-1 text-xs text-slate-500">Ringkasan tenant dan tanggal akhir layanan.</p></div><button onClick={() => selectView('schools')} className="text-xs font-bold text-blue-700 hover:underline">Semua sekolah →</button></div>
        <div className="divide-y divide-slate-100">{tenants.slice(0, 5).map(tenant => <div key={tenant.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-sm font-semibold">{tenant.name}</p><p className="mt-0.5 text-xs text-slate-500">{tenant.domain || tenant.id} · {tenant.plan?.name ?? 'Belum ada paket'}</p></div><div className="text-right"><StatusBadge value={tenant.status} /><p className="mt-1 text-[10px] text-slate-500">Berakhir {tenant.subscription?.ends_at ?? '—'}</p></div></div>)}{tenants.length === 0 && <p className="py-8 text-center text-sm text-slate-500">Belum ada tenant pada halaman ini.</p>}</div>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-700"><Activity size={18} /></span><div><h3 className="font-bold">Kesehatan SaaS</h3><p className="text-xs text-slate-500">Indikator operasional yang perlu dipantau.</p></div></div>
        <div className="space-y-3 text-sm">
          <HealthRow icon={<Users size={16} />} label="Tenant terdaftar" value={String(overview?.tenants ?? 0)} />
          <HealthRow icon={<CalendarClock size={16} />} label="Perlu renewal ≤ 30 hari" value={String(overview?.expiring ?? 0)} alert={Boolean(overview?.expiring)} />
          <HealthRow icon={<CreditCard size={16} />} label="Paket aktif" value={`${plans.filter(plan => plan.is_active).length}`} />
          <HealthRow icon={<ShieldCheck size={16} />} label="Tenant suspended / expired" value={String(overview?.suspended ?? 0)} alert={Boolean(overview?.suspended)} />
        </div>
        <p className="mt-4 rounded-xl bg-amber-50 p-3 text-xs leading-5 text-amber-800">Nilai billing merupakan estimasi harga tahunan kontrak aktif, bukan penerimaan aktual. Invoice dan rekonsiliasi pembayaran perlu payment gateway.</p>
      </div>
    </section>
  </>
}

function RegisterSchoolForm({ form, plans, rootDomain, saving, loading, setForm, onSubmit }: {
  form: { name: string; subdomain: string; school_code: string; admin_name: string; admin_email: string; admin_username: string; admin_password: string; admin_password_confirmation: string; plan_id: string }
  plans: SubscriptionPlan[]
  rootDomain: string
  saving: boolean
  loading: boolean
  setForm: (update: (current: { name: string; subdomain: string; school_code: string; admin_name: string; admin_email: string; admin_username: string; admin_password: string; admin_password_confirmation: string; plan_id: string }) => { name: string; subdomain: string; school_code: string; admin_name: string; admin_email: string; admin_username: string; admin_password: string; admin_password_confirmation: string; plan_id: string }) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const availablePlans = plans.filter(plan => plan.is_active)
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="mb-5 flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><Plus size={19} /></div><div><h3 className="font-bold">Daftarkan sekolah</h3><p className="text-xs text-slate-500">Buat tenant, domain, dan langganan trial.</p></div></div>
    <form onSubmit={onSubmit} className="space-y-4">
      <Field label="Nama sekolah"><input required maxLength={255} value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} className={inputClass} placeholder="SMA Contoh" /></Field>
      <Field label="Subdomain"><div className="flex"><input required minLength={2} maxLength={50} pattern="[a-z0-9]([a-z0-9-]*[a-z0-9])?" value={form.subdomain} onChange={event => setForm(current => ({ ...current, subdomain: event.target.value.toLowerCase() }))} className={`${inputClass} min-w-0 rounded-r-none`} placeholder="sma-contoh" /><span className="inline-flex items-center rounded-r-lg border border-l-0 border-slate-300 bg-slate-50 px-3 text-xs text-slate-500">.{rootDomain}</span></div></Field>
      <Field label="Kode sekolah (opsional)"><input maxLength={30} value={form.school_code} onChange={event => setForm(current => ({ ...current, school_code: event.target.value }))} className={inputClass} placeholder="SCH-001" /></Field>
      <Field label="Nama admin sekolah"><input required maxLength={150} value={form.admin_name} onChange={event => setForm(current => ({ ...current, admin_name: event.target.value }))} className={inputClass} placeholder="Nama administrator" /></Field>
      <Field label="Email admin sekolah"><input required type="email" maxLength={255} value={form.admin_email} onChange={event => setForm(current => ({ ...current, admin_email: event.target.value }))} className={inputClass} placeholder="admin@sekolah.sch.id" /></Field>
      <Field label="Username admin sekolah"><input required maxLength={80} pattern="[A-Za-z0-9_-]+" autoComplete="username" value={form.admin_username} onChange={event => setForm(current => ({ ...current, admin_username: event.target.value }))} className={inputClass} placeholder="adminsekolah" /></Field>
      <Field label="Password awal (minimal 12 karakter)"><input required type="password" minLength={12} autoComplete="new-password" value={form.admin_password} onChange={event => setForm(current => ({ ...current, admin_password: event.target.value }))} className={inputClass} /></Field>
      <Field label="Konfirmasi password awal"><input required type="password" minLength={12} autoComplete="new-password" value={form.admin_password_confirmation} onChange={event => setForm(current => ({ ...current, admin_password_confirmation: event.target.value }))} className={inputClass} /></Field>
      <Field label="Paket awal"><select required value={form.plan_id} onChange={event => setForm(current => ({ ...current, plan_id: event.target.value }))} className={inputClass}><option value="" disabled>Pilih paket</option>{availablePlans.map(plan => <option key={plan.id} value={plan.id}>{plan.name} — {currency(plan.price_yearly)}/tahun</option>)}</select></Field>
      <button disabled={saving || loading || availablePlans.length === 0} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50">{saving ? 'Mendaftarkan…' : 'Daftarkan tenant'}</button>
    </form>
    <p className="mt-3 text-xs leading-5 text-slate-500">Trial 14 hari. Password tidak dapat dilihat kembali setelah akun dibuat. DNS wildcard dan HTTPS tetap harus dikonfigurasi di VPS.</p>
  </div>
}

function TenantList({ tenants, meta, plans, drafts, setDrafts, loading, search, status, selectedPlan, page, setSearch, setStatus, setPlan, setPage, onStatusChange, onSaveBilling, onRetryProvisioning, onDelete, onResetAdminPassword }: {
  tenants: ManagedTenant[]
  meta: TenantListMeta | null
  plans: SubscriptionPlan[]
  drafts: Record<string, TenantDraft>
  setDrafts: (update: (current: Record<string, TenantDraft>) => Record<string, TenantDraft>) => void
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
  onSaveBilling: (tenant: ManagedTenant) => void
  onRetryProvisioning: (tenant: ManagedTenant) => void
  onDelete: (tenant: ManagedTenant) => void
  onResetAdminPassword: (tenant: ManagedTenant) => void
}) {
  const statusIsFixed = status === 'trial' || status === 'expiring' || status === 'expired'
  return <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3"><div><h3 className="font-bold">Data sekolah & billing</h3><p className="mt-1 text-xs text-slate-500">Paket, tanggal renewal, grace period, dan status layanan tiap tenant.</p></div><span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold">{meta?.total ?? tenants.length} sekolah</span></div>
    <div className="mb-4 grid gap-2 sm:grid-cols-[minmax(200px,1fr)_180px_180px]">
      <label className="relative"><Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><input aria-label="Cari sekolah" value={search} onChange={event => setSearch(event.target.value)} className={`${inputClass} pl-9`} placeholder="Cari nama, subdomain, kode..." /></label>
      <select aria-label="Filter status sekolah" value={status} disabled={statusIsFixed} onChange={event => setStatus(event.target.value)} className={inputClass}><option value="">Semua status</option><option value="trial">Trial</option><option value="active">Aktif</option><option value="grace_period">Grace period</option><option value="suspended">Suspended</option><option value="expired">Expired</option><option value="expiring">Renewal ≤ 30 hari</option><option value="terminated">Terminated</option></select>
      <select aria-label="Filter paket sekolah" value={selectedPlan} onChange={event => setPlan(event.target.value)} className={inputClass}><option value="">Semua paket</option>{plans.map(plan => <option key={plan.id} value={plan.id}>{plan.name}</option>)}</select>
    </div>
    {loading ? <p className="py-12 text-center text-sm text-slate-500">Memuat data sekolah dan billing…</p> : tenants.length === 0 ? <p className="rounded-xl bg-slate-50 p-8 text-center text-sm text-slate-500">Tidak ada sekolah yang sesuai filter.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[1050px] text-left text-sm"><thead><tr className="border-b border-slate-200 text-xs text-slate-500"><th className="pb-3 pr-4 font-semibold">Sekolah / subdomain</th><th className="pb-3 pr-4 font-semibold">Paket</th><th className="pb-3 pr-4 font-semibold">Mulai / berakhir</th><th className="pb-3 pr-4 font-semibold">Billing</th><th className="pb-3 pr-4 font-semibold">Status tenant</th><th className="pb-3 font-semibold">Tindakan</th></tr></thead><tbody>{tenants.map(tenant => <TenantRow key={tenant.id} tenant={tenant} plans={plans} drafts={drafts} setDrafts={setDrafts} onStatusChange={value => onStatusChange(tenant, value)} onSaveBilling={() => onSaveBilling(tenant)} onRetryProvisioning={() => onRetryProvisioning(tenant)} onDelete={() => onDelete(tenant)} onResetAdminPassword={() => onResetAdminPassword(tenant)} />)}</tbody></table></div>}
    {meta && meta.last_page > 1 && <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500"><span>Halaman {meta.current_page} dari {meta.last_page} · {meta.total} sekolah</span><div className="flex gap-2"><button disabled={page <= 1} onClick={() => setPage(page - 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 font-semibold disabled:opacity-40"><ChevronLeft size={14} /> Sebelumnya</button><button disabled={page >= meta.last_page} onClick={() => setPage(page + 1)} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 font-semibold disabled:opacity-40">Berikutnya <ChevronRight size={14} /></button></div></div>}
  </section>
}

function TenantRow({ tenant, plans, drafts, setDrafts, onStatusChange, onSaveBilling, onRetryProvisioning, onDelete, onResetAdminPassword }: {
  tenant: ManagedTenant
  plans: SubscriptionPlan[]
  drafts: Record<string, TenantDraft>
  setDrafts: (update: (current: Record<string, TenantDraft>) => Record<string, TenantDraft>) => void
  onStatusChange: (status: string) => void
  onSaveBilling: () => void
  onRetryProvisioning: () => void
  onDelete: () => void
  onResetAdminPassword: () => void
}) {
  const draft = drafts[tenant.id] ?? {
    planId: String(tenant.plan?.id ?? ''),
    endsAt: tenant.subscription?.ends_at ?? '',
    graceEndsAt: tenant.subscription?.grace_period_ends_at ?? '',
  }
  return <tr className="border-b border-slate-100 align-top last:border-0">
    <td className="py-4 pr-4"><p className="font-semibold">{tenant.name}</p><p className="mt-1 text-xs text-slate-500">{tenant.school_code || tenant.id}</p>{tenant.initial_admin && <><p className="mt-1 text-xs text-slate-600">Login admin: {tenant.initial_admin.username || tenant.initial_admin.email}</p><p className="text-[10px] text-slate-500">{tenant.initial_admin.email}</p></>}<a href={`https://${tenant.domain}`} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-xs text-blue-700 hover:underline">{tenant.domain || 'Belum ada domain'}{tenant.domain && <ExternalLink size={11} />}</a></td>
    <td className="py-4 pr-4"><select aria-label={`Paket ${tenant.name}`} value={draft.planId} onChange={event => setDrafts(current => ({ ...current, [tenant.id]: { ...draft, planId: event.target.value } }))} className="min-h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs"><option value="">Pilih paket</option>{plans.filter(plan => plan.is_active || plan.id === tenant.plan?.id).map(plan => <option key={plan.id} value={plan.id}>{plan.name}{!plan.is_active ? ' (nonaktif, langganan berjalan)' : ''}</option>)}</select><p className="mt-1 text-[10px] text-slate-500">{tenant.plan ? currency(tenant.plan.price_yearly) + '/tahun' : 'Belum ada paket'}</p></td>
    <td className="py-4 pr-4"><p className="text-xs text-slate-500">Mulai {tenant.subscription?.starts_at ?? '—'}</p><label className="mt-1 block text-[10px] text-slate-500">Berakhir<input aria-label={`Tanggal akhir billing ${tenant.name}`} type="date" value={draft.endsAt} onChange={event => setDrafts(current => ({ ...current, [tenant.id]: { ...draft, endsAt: event.target.value } }))} className="mt-1 min-h-8 rounded-lg border border-slate-300 px-2 text-xs text-slate-800" /></label><label className="mt-1 block text-[10px] text-slate-500">Akhir grace period<input aria-label={`Akhir grace period ${tenant.name}`} type="date" value={draft.graceEndsAt} onChange={event => setDrafts(current => ({ ...current, [tenant.id]: { ...draft, graceEndsAt: event.target.value } }))} className="mt-1 min-h-8 rounded-lg border border-slate-300 px-2 text-xs text-slate-800" /></label></td>
    <td className="py-4 pr-4"><StatusBadge value={tenant.billing_status} /><p className="mt-1 text-[10px] text-slate-500">{tenant.subscription?.is_active ? 'Subscription aktif' : 'Tidak aktif'}</p></td>
    <td className="py-4 pr-4"><select aria-label={`Status ${tenant.name}`} value={tenant.status} disabled={tenant.status === 'failed' || tenant.status === 'provisioning'} onChange={event => onStatusChange(event.target.value)} className="min-h-9 rounded-lg border border-slate-300 bg-white px-2 text-xs">{statusOptions.map(status => <option key={status} value={status}>{status.replace('_', ' ')}</option>)}{['failed', 'provisioning'].includes(tenant.status) && <option value={tenant.status}>{tenant.status}</option>}</select></td>
    <td className="py-4"><div className="flex flex-col gap-2"><button onClick={onSaveBilling} disabled={tenant.status === 'failed' || tenant.status === 'provisioning'} className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-bold text-blue-700 hover:bg-blue-100 disabled:opacity-50"><Check size={13} /> Simpan</button>{tenant.status === 'failed' && tenant.initial_admin && <button onClick={onRetryProvisioning} className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"><RefreshCw size={13} /> Coba lagi</button>}{tenant.initial_admin && tenant.status !== 'failed' && tenant.status !== 'provisioning' && <button onClick={onResetAdminPassword} className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><KeyRound size={13} /> Reset password admin</button>}<button onClick={onDelete} disabled={tenant.status === 'provisioning'} className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50"><Trash2 size={13} /> Hapus tenant</button></div></td>
  </tr>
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
  return <div className="grid gap-5 xl:grid-cols-[minmax(300px,.7fr)_minmax(0,1.3fr)]">
    <section className="h-fit rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-5 flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><SlidersHorizontal size={18} /></span><div><h3 className="font-bold">{editingId ? 'Ubah paket' : 'Buat paket kustom'}</h3><p className="text-xs text-slate-500">Atur harga, kuota, dan fitur berlangganan.</p></div></div>
      <form onSubmit={onSubmit} className="space-y-3">
        <Field label="Kode paket"><input required maxLength={50} pattern="[A-Za-z0-9_-]+" value={form.code} onChange={event => setForm({ ...form, code: event.target.value })} className={inputClass} placeholder="school-plus" /></Field>
        <Field label="Nama paket"><input required maxLength={100} value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} className={inputClass} placeholder="School Plus" /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Maks. siswa"><input required type="number" min="1" value={form.max_students} onChange={event => setForm({ ...form, max_students: event.target.value })} className={inputClass} /></Field><Field label="Penyimpanan (GB)"><input required type="number" min="1" value={form.max_storage_gb} onChange={event => setForm({ ...form, max_storage_gb: event.target.value })} className={inputClass} /></Field></div>
        <Field label="CBT bersamaan"><input required type="number" min="1" value={form.max_concurrent_cbt} onChange={event => setForm({ ...form, max_concurrent_cbt: event.target.value })} className={inputClass} /></Field>
        <Field label="Harga per tahun (IDR)"><input required type="number" min="0" step="1000" value={form.price_yearly} onChange={event => setForm({ ...form, price_yearly: event.target.value })} className={inputClass} placeholder="12000000" /></Field>
        <Field label="Fitur (pisahkan dengan koma)"><input value={form.features} onChange={event => setForm({ ...form, features: event.target.value })} className={inputClass} placeholder="attendance, gradebook, custom_domain" /></Field>
        <div className="flex gap-2"><button disabled={saving || loading} className="min-h-10 flex-1 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white hover:bg-blue-700 disabled:opacity-50">{saving ? 'Menyimpan…' : editingId ? 'Simpan perubahan' : 'Buat paket'}</button>{editingId && <button type="button" onClick={onCancelEdit} className="rounded-xl border border-slate-200 px-4 text-sm font-semibold hover:bg-slate-50">Batal</button>}</div>
      </form>
      <p className="mt-3 text-xs leading-5 text-slate-500">Paket yang sudah terhubung ke sekolah tidak dihapus; nonaktifkan agar tidak dapat dipilih oleh tenant baru.</p>
    </section>
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-4 flex items-center justify-between"><div><h3 className="font-bold">Katalog paket</h3><p className="mt-1 text-xs text-slate-500">Termasuk paket standar dan paket buatan sendiri.</p></div><span className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-bold">{plans.length} paket</span></div>
      {loading ? <p className="py-12 text-center text-sm text-slate-500">Memuat paket…</p> : <div className="grid gap-4 md:grid-cols-2">{plans.map(plan => <article key={plan.id} className={`rounded-2xl border p-4 ${plan.is_active ? 'border-slate-200' : 'border-slate-200 bg-slate-50 opacity-75'}`}>
        <div className="flex items-start justify-between gap-3"><div><div className="flex items-center gap-2"><h4 className="font-bold">{plan.name}</h4><span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${plan.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-200 text-slate-600'}`}>{plan.is_active ? 'Aktif' : 'Nonaktif'}</span></div><p className="mt-1 text-xs text-slate-500">{plan.code} · dipakai {plan.subscriptions_count} sekolah</p></div><span className="whitespace-nowrap text-xs font-bold text-blue-700">{currency(plan.price_yearly)}/thn</span></div>
        <div className="mt-4 grid grid-cols-3 gap-2 text-center"><Quota value={plan.max_students.toLocaleString('id-ID')} label="siswa" /><Quota value={`${plan.max_storage_gb} GB`} label="storage" /><Quota value={plan.max_concurrent_cbt.toLocaleString('id-ID')} label="CBT" /></div>
        <p className="mt-3 min-h-10 border-t border-slate-100 pt-3 text-xs leading-5 text-slate-500">{plan.features?.join(' · ') || 'Tanpa fitur tambahan'}</p>
        <div className="mt-3 flex gap-2"><button onClick={() => onEdit(plan)} className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold hover:bg-slate-50">Ubah paket</button><button onClick={() => onToggle(plan)} className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-bold hover:bg-slate-50">{plan.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button></div>
      </article>)}</div>}
    </section>
  </div>
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-700">{label}</span>{children}</label>
}

function StatusBadge({ value }: { value: string }) {
  const alert = ['suspended', 'expired', 'terminated', 'inactive'].includes(value)
  const warning = ['trial', 'grace_period', 'expiring'].includes(value)
  const label = value.replaceAll('_', ' ')
  return <span className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-bold capitalize ${alert ? 'bg-red-50 text-red-700' : warning ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-700'}`}>{label}</span>
}

function HealthRow({ icon, label, value, alert = false }: { icon: ReactNode; label: string; value: string; alert?: boolean }) {
  return <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5"><span className="flex items-center gap-2 text-slate-600">{icon}{label}</span><span className={`font-bold ${alert ? 'text-amber-700' : 'text-slate-900'}`}>{value}</span></div>
}

function Quota({ value, label }: { value: string; label: string }) {
  return <div className="rounded-lg bg-slate-50 px-2 py-2"><p className="text-sm font-bold">{value}</p><p className="mt-0.5 text-[10px] text-slate-500">{label}</p></div>
}
