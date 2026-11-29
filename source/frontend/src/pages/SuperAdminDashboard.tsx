import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import {
  Activity, AlertTriangle, ArrowRight, BadgeDollarSign, Building2, Calendar,
  CalendarClock, Check, CheckCircle2, ChevronLeft, ChevronRight, Clock,
  Copy, CreditCard, DollarSign, Download, ExternalLink, FileText, Filter,
  Gauge, Globe, HardDrive, LogOut, Mail, Megaphone, Phone, Plus,
  Printer, RefreshCw, Search, Server, Share2, ShieldCheck,
  SlidersHorizontal, Sparkles, Trash2, Users, X,
} from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router'
import { useAuth } from '@/features/auth/AuthContext'
import {
  superAdminApi,
  type ManagedTenant,
  type PlanPayload,
  type SubscriptionPlan,
  type SuperAdminOverview,
  type TenantInvoice,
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

type InvoiceFormState = {
  tenant_id: string
  plan_id: string
  title: string
  amount: string
  due_date: string
  period_start: string
  period_end: string
  payment_method: string
  notes: string
}

const navigation: { id: PortalView; label: string; icon: typeof Gauge }[] = [
  { id: 'overview', label: 'Ringkasan', icon: Gauge },
  { id: 'schools', label: 'Sekolah & Subdomain', icon: Building2 },
  { id: 'trials', label: 'Masa Trial', icon: Sparkles },
  { id: 'expiring', label: 'Akan Kedaluwarsa', icon: CalendarClock },
  { id: 'expired', label: 'Kedaluwarsa & Suspended', icon: AlertTriangle },
  { id: 'billing', label: 'Billing & Penagihan', icon: CreditCard },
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

function getWhatsAppInvoiceMessage(invoice: TenantInvoice): string {
  const schoolName = invoice.tenant?.name || 'Sekolah'
  const invNumber = invoice.invoice_number
  const title = invoice.title
  const amount = currency(invoice.amount)
  const dueDate = invoice.due_date
  const period = invoice.period_start && invoice.period_end ? `${invoice.period_start} s/d ${invoice.period_end}` : '-'

  return `Halo Bapak/Ibu Pimpinan & Pengelola Keuangan ${schoolName},\n\nBerikut kami sampaikan rincian tagihan langganan portal aplikasi pendidikan appleEdu:\n\n📄 *No. Invoice:* ${invNumber}\n📌 *Layanan:* ${title}\n⏳ *Periode:* ${period}\n💰 *Total Tagihan:* ${amount}\n📅 *Batas Jatuh Tempo:* ${dueDate}\n\n*Rekening Pembayaran Resmi:*\nBank BCA: 800-1234-567\nBank Mandiri: 137-00-9876543-2\na.n. PT AppleEdu Teknologi Indonesia\n\nSetelah pembayaran ditransfer, mohon konfirmasi bukti transaksi dengan membalas pesan ini agar layanan langsung diperpanjang secara otomatis. Terima kasih.`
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
  const [invoices, setInvoices] = useState<TenantInvoice[]>([])
  const [invoiceMeta, setInvoiceMeta] = useState<TenantListMeta | null>(null)

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  // Filters for Tenants
  const [tenantSearch, setTenantSearch] = useState('')
  const [tenantStatus, setTenantStatus] = useState('')
  const [tenantPlan, setTenantPlan] = useState('')
  const [tenantPage, setTenantPage] = useState(1)

  // Filters for Invoices
  const [invoiceSearch, setInvoiceSearch] = useState('')
  const [invoiceStatus, setInvoiceStatus] = useState('')
  const [invoicePage, setInvoicePage] = useState(1)

  // Drawer / Modals
  const [isAddSchoolOpen, setIsAddSchoolOpen] = useState(false)
  const [schoolForm, setSchoolForm] = useState({ name: '', subdomain: '', school_code: '', admin_name: '', admin_email: '', plan_id: '' })
  const [newTenantCredentials, setNewTenantCredentials] = useState<{ domain: string; adminEmail: string; password: string; name: string } | null>(null)

  const [editingBillingTenant, setEditingBillingTenant] = useState<ManagedTenant | null>(null)
  const [billingModalForm, setBillingModalForm] = useState({ planId: '', endsAt: '', graceEndsAt: '' })

  // Invoice Creation Modal
  const [isCreateInvoiceOpen, setIsCreateInvoiceOpen] = useState(false)
  const [invoiceForm, setInvoiceForm] = useState<InvoiceFormState>({
    tenant_id: '',
    plan_id: '',
    title: '',
    amount: '',
    due_date: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    period_start: new Date().toISOString().split('T')[0],
    period_end: new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
    payment_method: 'Transfer Bank Mandiri / BCA',
    notes: 'Pembayaran tagihan tahunan sistem portal akademik appleEdu.',
  })

  // Viewing / Printing Invoice
  const [viewingInvoice, setViewingInvoice] = useState<TenantInvoice | null>(null)
  const [copiedInvoiceId, setCopiedInvoiceId] = useState<number | null>(null)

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
      //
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

  async function loadInvoices(page = invoicePage) {
    try {
      const response = await superAdminApi.invoices({
        search: invoiceSearch.trim() || undefined,
        status: invoiceStatus || undefined,
        page,
      })
      setInvoices(response.data)
      setInvoiceMeta(response.meta)
    } catch {
      // Table may be empty or migrating
    }
  }

  async function load() {
    setLoading(true)
    setError('')
    try {
      await Promise.all([
        loadOverviewAndPlans(),
        loadTenants(tenantPage),
        loadInvoices(invoicePage),
      ])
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

  useEffect(() => {
    if (view === 'billing' || view === 'overview') {
      void loadInvoices(invoicePage)
    }
  }, [view, invoiceSearch, invoiceStatus, invoicePage])

  function selectView(nextView: PortalView) {
    setSearchParams(nextView === 'overview' ? {} : { view: nextView })
    setTenantPage(1)
    setTenantStatus('')
    setTenantSearch('')
    setTenantPlan('')
    setInvoicePage(1)
    setInvoiceSearch('')
    setInvoiceStatus('')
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

  // Generate / Create Invoice Action
  function triggerCreateInvoice(prefillTenant?: ManagedTenant) {
    if (prefillTenant) {
      const plan = plans.find(p => p.id === prefillTenant.plan?.id) || plans[0]
      setInvoiceForm({
        tenant_id: prefillTenant.id,
        plan_id: plan ? String(plan.id) : '',
        title: `Tagihan Langganan ${plan?.name ?? 'SaaS'} - ${prefillTenant.name}`,
        amount: plan ? String(plan.price_yearly) : '12000000',
        due_date: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
        period_start: prefillTenant.subscription?.ends_at || new Date().toISOString().split('T')[0],
        period_end: new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
        payment_method: 'Transfer Bank Mandiri / BCA',
        notes: `Tagihan perpanjangan langganan portal akademik appleEdu untuk ${prefillTenant.name}.`,
      })
    } else {
      const defaultTenant = tenants[0]
      const defaultPlan = plans[0]
      setInvoiceForm({
        tenant_id: defaultTenant?.id || '',
        plan_id: defaultPlan ? String(defaultPlan.id) : '',
        title: defaultPlan ? `Tagihan Langganan ${defaultPlan.name}` : 'Tagihan Langganan Tahunan appleEdu',
        amount: defaultPlan ? String(defaultPlan.price_yearly) : '12000000',
        due_date: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
        period_start: new Date().toISOString().split('T')[0],
        period_end: new Date(Date.now() + 365 * 86400000).toISOString().split('T')[0],
        payment_method: 'Transfer Bank Mandiri / BCA',
        notes: 'Tagihan resmi portal akademik appleEdu.',
      })
    }
    setIsCreateInvoiceOpen(true)
  }

  async function handleCreateInvoice(e: FormEvent) {
    e.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const res = await superAdminApi.createInvoice({
        tenant_id: invoiceForm.tenant_id,
        plan_id: invoiceForm.plan_id ? Number(invoiceForm.plan_id) : undefined,
        title: invoiceForm.title.trim(),
        amount: Number(invoiceForm.amount),
        due_date: invoiceForm.due_date,
        period_start: invoiceForm.period_start || undefined,
        period_end: invoiceForm.period_end || undefined,
        payment_method: invoiceForm.payment_method,
        notes: invoiceForm.notes,
      })
      setNotice(`Tagihan ${res.data.invoice_number} berhasil dibuat untuk ${res.data.tenant?.name || 'Tenant'}.`)
      setIsCreateInvoiceOpen(false)
      await loadInvoices(1)
      setInvoicePage(1)
      if (view !== 'billing') {
        selectView('billing')
      }
    } catch (cause) {
      setError(errorMessage(cause))
    } finally {
      setSaving(false)
    }
  }

  async function handleMarkPaid(invoice: TenantInvoice) {
    setError('')
    setNotice('')
    try {
      const res = await superAdminApi.updateInvoice(invoice.id, { status: 'paid' })
      setNotice(`Invoice ${invoice.invoice_number} berhasil ditandai LUNAS dan langganan diperpanjang.`)
      await Promise.all([loadInvoices(), loadTenants(), loadOverviewAndPlans()])
      if (viewingInvoice?.id === invoice.id) {
        setViewingInvoice(res.data)
      }
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  async function handleDeleteInvoice(invoice: TenantInvoice) {
    if (!confirm(`Hapus invoice ${invoice.invoice_number}?`)) return
    setError('')
    setNotice('')
    try {
      await superAdminApi.deleteInvoice(invoice.id)
      setNotice(`Invoice ${invoice.invoice_number} berhasil dihapus.`)
      await loadInvoices()
      if (viewingInvoice?.id === invoice.id) {
        setViewingInvoice(null)
      }
    } catch (cause) {
      setError(errorMessage(cause))
    }
  }

  function handleCopyWhatsApp(invoice: TenantInvoice) {
    const text = getWhatsAppInvoiceMessage(invoice)
    void navigator.clipboard.writeText(text)
    setCopiedInvoiceId(invoice.id)
    setTimeout(() => setCopiedInvoiceId(null), 3000)
  }

  async function extendTrial(tenant: ManagedTenant, days = 7) {
    setError('')
    setNotice('')
    try {
      const currentEnds = tenant.subscription?.ends_at ? new Date(tenant.subscription.ends_at) : new Date()
      const newEnds = new Date(currentEnds.getTime() + days * 86400000).toISOString().split('T')[0]
      await superAdminApi.updateTenant(tenant.id, {
        status: 'trial',
        ends_at: newEnds,
      })
      setNotice(`Masa trial ${tenant.name} berhasil diperpanjang +${days} hari (s/d ${newEnds}).`)
      await Promise.all([loadOverviewAndPlans(), loadTenants()])
    } catch (cause) {
      setError(errorMessage(cause))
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

        {/* Server Status */}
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

        {/* Navigation Menu */}
        <div className="mt-5 px-3">
          <p className="px-3 text-[10px] font-bold uppercase tracking-[.15em] text-slate-400">Modul Manajemen</p>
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
                  {id === 'expired' && (overview?.suspended ?? 0) > 0 && (
                    <span className="rounded-full bg-red-400/20 px-1.5 py-0.5 text-[10px] font-bold text-red-300">
                      {overview?.suspended}
                    </span>
                  )}
                  {id === 'billing' && invoices.filter(i => i.status === 'unpaid').length > 0 && (
                    <span className="rounded-full bg-emerald-400/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                      {invoices.filter(i => i.status === 'unpaid').length} tagihan
                    </span>
                  )}
                </button>
              )
            })}
          </nav>
        </div>

        {/* Action Shortcuts */}
        <div className="mt-6 px-3">
          <p className="px-3 text-[10px] font-bold uppercase tracking-[.15em] text-slate-400">Aksi Cepat SaaS</p>
          <div className="mt-2 space-y-1">
            <button
              onClick={() => triggerCreateInvoice()}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-300 hover:bg-slate-800/80 hover:text-white transition"
            >
              <DollarSign size={15} className="text-emerald-400" />
              <span>Generate Billing Baru</span>
            </button>
            <button
              onClick={() => setIsAddSchoolOpen(true)}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-300 hover:bg-slate-800/80 hover:text-white transition"
            >
              <Plus size={15} className="text-blue-400" />
              <span>Daftarkan Sekolah</span>
            </button>
            <button
              onClick={() => setIsAnnouncementOpen(true)}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-slate-300 hover:bg-slate-800/80 hover:text-white transition"
            >
              <Megaphone size={15} className="text-amber-400" />
              <span>Siaran Pengumuman</span>
              {announcement.active && <span className="ml-auto h-2 w-2 rounded-full bg-amber-400" />}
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
              onClick={() => triggerCreateInvoice()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 transition"
            >
              <DollarSign size={14} />
              <span className="hidden sm:inline">Generate Billing</span>
              <span className="sm:hidden">Tagihan</span>
            </button>

            <button
              onClick={() => setIsAddSchoolOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 transition"
            >
              <Plus size={14} />
              <span className="hidden sm:inline">Tambah Sekolah</span>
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

        {/* Mobile Subnav */}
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

        {/* Global Announcement Alert Banner */}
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

        {/* Main Body */}
        <div className="mx-auto w-full max-w-[1580px] space-y-5 p-4 sm:p-6">
          {/* Alerts */}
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
                    Simpan kredensial ini dan serahkan kepada penanggung jawab sekolah:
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

          {/* 1. Overview View */}
          {view === 'overview' && (
            <ExecutiveOverview
              overview={overview}
              loading={loading}
              selectView={selectView}
              tenants={tenants}
              plans={plans}
              invoices={invoices}
              onOpenAddSchool={() => setIsAddSchoolOpen(true)}
              onOpenAnnouncement={() => setIsAnnouncementOpen(true)}
              onOpenBillingModal={openBillingModal}
              onTriggerCreateInvoice={triggerCreateInvoice}
              onViewInvoice={setViewingInvoice}
            />
          )}

          {/* 2. Sekolah & Subdomain View */}
          {view === 'schools' && (
            <SchoolsDirectoryView
              tenants={tenants}
              meta={tenantMeta}
              loading={loading}
              search={tenantSearch}
              page={tenantPage}
              setSearch={v => { setTenantSearch(v); setTenantPage(1) }}
              setPage={setTenantPage}
              onStatusChange={changeStatus}
              onOpenBillingModal={openBillingModal}
              onRetryProvisioning={retryProvisioning}
              onOpenAddSchool={() => setIsAddSchoolOpen(true)}
              onTriggerCreateInvoice={triggerCreateInvoice}
            />
          )}

          {/* 3. Masa Trial View */}
          {view === 'trials' && (
            <TrialsManagementView
              tenants={tenants.filter(t => t.status === 'trial')}
              loading={loading}
              onExtendTrial={extendTrial}
              onOpenBillingModal={openBillingModal}
              onTriggerCreateInvoice={triggerCreateInvoice}
            />
          )}

          {/* 4. Akan Kedaluwarsa View */}
          {view === 'expiring' && (
            <ExpiringRenewalView
              tenants={tenants.filter(t => t.billing_status === 'expiring' || t.status === 'grace_period')}
              loading={loading}
              onTriggerCreateInvoice={triggerCreateInvoice}
              onOpenBillingModal={openBillingModal}
            />
          )}

          {/* 5. Kedaluwarsa & Suspended View */}
          {view === 'expired' && (
            <ExpiredSuspendedView
              tenants={tenants.filter(t => t.status === 'suspended' || t.status === 'expired' || t.status === 'terminated')}
              loading={loading}
              onStatusChange={changeStatus}
              onTriggerCreateInvoice={triggerCreateInvoice}
              onOpenBillingModal={openBillingModal}
            />
          )}

          {/* 6. Dedicated Billing & Penagihan View */}
          {view === 'billing' && (
            <BillingInvoicesView
              invoices={invoices}
              meta={invoiceMeta}
              tenants={tenants}
              loading={loading}
              search={invoiceSearch}
              status={invoiceStatus}
              page={invoicePage}
              setSearch={v => { setInvoiceSearch(v); setInvoicePage(1) }}
              setStatus={v => { setInvoiceStatus(v); setInvoicePage(1) }}
              setPage={setInvoicePage}
              onTriggerCreateInvoice={triggerCreateInvoice}
              onViewInvoice={setViewingInvoice}
              onMarkPaid={handleMarkPaid}
              onDeleteInvoice={handleDeleteInvoice}
              onCopyWhatsApp={handleCopyWhatsApp}
              copiedInvoiceId={copiedInvoiceId}
              overview={overview}
            />
          )}

          {/* 7. Katalog Paket View */}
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

      {/* Modal: Generate Billing / Buat Invoice Baru */}
      {isCreateInvoiceOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm" onMouseDown={() => setIsCreateInvoiceOpen(false)}>
          <div
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
            onMouseDown={e => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
                  <DollarSign size={16} />
                </span>
                <div>
                  <h3 className="text-sm font-bold text-slate-800">Generate Tagihan / Buat Invoice Baru</h3>
                  <p className="text-[11px] text-slate-400">Terbitkan invoice resmi untuk penagihan ke sekolah.</p>
                </div>
              </div>
              <button
                onClick={() => setIsCreateInvoiceOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateInvoice} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Pilih Sekolah (Tenant)</label>
                <select
                  required
                  value={invoiceForm.tenant_id}
                  onChange={e => {
                    const selId = e.target.value
                    const t = tenants.find(x => x.id === selId)
                    const pl = plans.find(p => p.id === t?.plan?.id) || plans[0]
                    setInvoiceForm(c => ({
                      ...c,
                      tenant_id: selId,
                      plan_id: pl ? String(pl.id) : c.plan_id,
                      amount: pl ? String(pl.price_yearly) : c.amount,
                      title: t ? `Tagihan Langganan ${pl?.name ?? 'SaaS'} - ${t.name}` : c.title,
                    }))
                  }}
                  className={`${inputClass} mt-1`}
                >
                  <option value="" disabled>Pilih Sekolah Tujuan</option>
                  {tenants.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.domain || t.id})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Paket Langganan / Rujukan</label>
                <select
                  value={invoiceForm.plan_id}
                  onChange={e => {
                    const plId = e.target.value
                    const pl = plans.find(p => p.id === Number(plId))
                    setInvoiceForm(c => ({
                      ...c,
                      plan_id: plId,
                      amount: pl ? String(pl.price_yearly) : c.amount,
                    }))
                  }}
                  className={`${inputClass} mt-1`}
                >
                  <option value="">Tanpa Paket Khusus (Kustom)</option>
                  {plans.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} — {currency(p.price_yearly)}/thn
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Judul / Perihal Tagihan</label>
                <input
                  required
                  value={invoiceForm.title}
                  onChange={e => setInvoiceForm(c => ({ ...c, title: e.target.value }))}
                  className={`${inputClass} mt-1`}
                  placeholder="Tagihan Langganan Tahunan Portal Akademik 2026/2027"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Nominal Tagihan (IDR)</label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="1000"
                    value={invoiceForm.amount}
                    onChange={e => setInvoiceForm(c => ({ ...c, amount: e.target.value }))}
                    className={`${inputClass} mt-1 font-semibold text-blue-700`}
                    placeholder="12000000"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Batas Jatuh Tempo</label>
                  <input
                    required
                    type="date"
                    value={invoiceForm.due_date}
                    onChange={e => setInvoiceForm(c => ({ ...c, due_date: e.target.value }))}
                    className={`${inputClass} mt-1`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Awal Periode Layanan</label>
                  <input
                    type="date"
                    value={invoiceForm.period_start}
                    onChange={e => setInvoiceForm(c => ({ ...c, period_start: e.target.value }))}
                    className={`${inputClass} mt-1`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">Akhir Periode Layanan</label>
                  <input
                    type="date"
                    value={invoiceForm.period_end}
                    onChange={e => setInvoiceForm(c => ({ ...c, period_end: e.target.value }))}
                    className={`${inputClass} mt-1`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Metode & Petunjuk Pembayaran</label>
                <input
                  value={invoiceForm.payment_method}
                  onChange={e => setInvoiceForm(c => ({ ...c, payment_method: e.target.value }))}
                  className={`${inputClass} mt-1`}
                  placeholder="Transfer Bank BCA: 800-1234-567 a.n. PT AppleEdu Teknologi"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">Catatan Tambahan (Opsional)</label>
                <textarea
                  rows={2}
                  value={invoiceForm.notes}
                  onChange={e => setInvoiceForm(c => ({ ...c, notes: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 p-2 text-xs outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  placeholder="Harap sertakan bukti transfer atau konfirmasi ke bendahara/admin..."
                />
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setIsCreateInvoiceOpen(false)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving || !invoiceForm.tenant_id}
                  className="rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
                >
                  {saving ? 'Menerbitkan...' : 'Terbitkan Invoice Sekarang'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: View / Print Invoice Resmi */}
      {viewingInvoice && (
        <InvoiceDetailModal
          invoice={viewingInvoice}
          onClose={() => setViewingInvoice(null)}
          onMarkPaid={() => void handleMarkPaid(viewingInvoice)}
          onCopyWhatsApp={() => handleCopyWhatsApp(viewingInvoice)}
          isCopied={copiedInvoiceId === viewingInvoice.id}
        />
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

      {/* Modal: Global Announcement */}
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

/** 1. Executive Overview View */
function ExecutiveOverview({
  overview,
  loading,
  selectView,
  tenants,
  plans,
  invoices,
  onOpenAddSchool,
  onOpenAnnouncement,
  onOpenBillingModal,
  onTriggerCreateInvoice,
  onViewInvoice,
}: {
  overview: SuperAdminOverview | null
  loading: boolean
  selectView: (view: PortalView) => void
  tenants: ManagedTenant[]
  plans: SubscriptionPlan[]
  invoices: TenantInvoice[]
  onOpenAddSchool: () => void
  onOpenAnnouncement: () => void
  onOpenBillingModal: (tenant: ManagedTenant) => void
  onTriggerCreateInvoice: (tenant?: ManagedTenant) => void
  onViewInvoice: (inv: TenantInvoice) => void
}) {
  const unpaidInvoices = invoices.filter(i => i.status === 'unpaid')
  const totalUnpaidAmount = unpaidInvoices.reduce((acc, curr) => acc + curr.amount, 0)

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
      label: 'Tagihan Tertunda (Unpaid)',
      value: currency(totalUnpaidAmount),
      sub: `${unpaidInvoices.length} invoice belum lunas`,
      icon: CreditCard,
      view: 'billing' as PortalView,
      color: 'text-rose-600 bg-rose-50',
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
              onClick={() => onTriggerCreateInvoice()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-600 transition"
            >
              <DollarSign size={15} />
              Generate Billing
            </button>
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

      {/* Dual Column: Quick Tenants & Invoices */}
      <section className="grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        {/* Recent Schools with Direct Portal Jump */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-800">Sekolah Terdaftar & Akses Portal</h3>
              <p className="text-[11px] text-slate-400">Akses langsung ke portal sekolah dan status langganan.</p>
            </div>
            <button
              onClick={() => selectView('schools')}
              className="text-xs font-bold text-blue-600 hover:underline"
            >
              Lihat Semua ({tenants.length}) →
            </button>
          </div>

          <div className="mt-3 divide-y divide-slate-100">
            {tenants.slice(0, 5).map(tenant => {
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
                      onClick={() => onTriggerCreateInvoice(tenant)}
                      title="Generate Tagihan untuk tenant ini"
                      className="rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 transition"
                    >
                      + Tagihan
                    </button>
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

        {/* Recent Invoices Pipeline */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
                <FileText size={16} />
              </span>
              <div>
                <h3 className="text-sm font-bold text-slate-800">Tagihan Penagihan Terbaru</h3>
                <p className="text-[11px] text-slate-400">Invoice penerimaan langganan tenant.</p>
              </div>
            </div>
            <button
              onClick={() => selectView('billing')}
              className="text-xs font-bold text-blue-600 hover:underline"
            >
              Semua Tagihan →
            </button>
          </div>

          <div className="mt-3 divide-y divide-slate-100">
            {invoices.slice(0, 5).map(inv => (
              <div key={inv.id} className="flex items-center justify-between py-2.5 text-xs">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-800">{inv.invoice_number}</span>
                    <InvoiceStatusBadge status={inv.status} />
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 truncate max-w-[220px]">
                    {inv.tenant?.name || inv.title}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-bold text-slate-800">{currency(inv.amount)}</p>
                  <button
                    onClick={() => onViewInvoice(inv)}
                    className="text-[10px] font-semibold text-blue-600 hover:underline"
                  >
                    Lihat Invoice
                  </button>
                </div>
              </div>
            ))}
            {invoices.length === 0 && (
              <div className="py-8 text-center">
                <p className="text-xs text-slate-400">Belum ada invoice diterbitkan.</p>
                <button
                  onClick={() => onTriggerCreateInvoice()}
                  className="mt-2 text-xs font-bold text-emerald-600 hover:underline"
                >
                  + Generate Tagihan Pertama Sekarang
                </button>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

/** 2. Sekolah & Subdomain View (Schools Directory) */
function SchoolsDirectoryView({
  tenants,
  meta,
  loading,
  search,
  page,
  setSearch,
  setPage,
  onStatusChange,
  onOpenBillingModal,
  onRetryProvisioning,
  onOpenAddSchool,
  onTriggerCreateInvoice,
}: {
  tenants: ManagedTenant[]
  meta: TenantListMeta | null
  loading: boolean
  search: string
  page: number
  setSearch: (v: string) => void
  setPage: (v: number) => void
  onStatusChange: (t: ManagedTenant, s: string) => void
  onOpenBillingModal: (t: ManagedTenant) => void
  onRetryProvisioning: (t: ManagedTenant) => void
  onOpenAddSchool: () => void
  onTriggerCreateInvoice: (t: ManagedTenant) => void
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-800">Master Data Sekolah & Subdomain</h3>
          <p className="text-xs text-slate-400">
            Kelola direktori sekolah terdaftar, subdomain, status database multi-tenant, dan akun administrator sekolah.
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
            <span>Tambah Sekolah Baru</span>
          </button>
        </div>
      </div>

      <div className="relative max-w-md">
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          className={`${inputClass} pl-9`}
          placeholder="Cari nama sekolah, subdomain, kode sekolah..."
        />
      </div>

      {loading ? (
        <div className="py-16 text-center text-xs text-slate-400">Memuat data direktori sekolah...</div>
      ) : tenants.length === 0 ? (
        <div className="rounded-xl bg-slate-50 py-12 text-center text-xs text-slate-500">
          Tidak ada data sekolah ditemukan.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[980px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600">
              <tr>
                <th className="py-2.5 px-3.5">Nama Sekolah & Kode</th>
                <th className="py-2.5 px-3.5">Subdomain & Portal</th>
                <th className="py-2.5 px-3.5">Administrator PIC</th>
                <th className="py-2.5 px-3.5">Paket Layanan</th>
                <th className="py-2.5 px-3.5">Status Akun</th>
                <th className="py-2.5 px-3.5 text-right">Aksi Tindakan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tenants.map(tenant => {
                const portalUrl = getTenantPortalUrl(tenant)
                return (
                  <tr key={tenant.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3 px-3.5">
                      <p className="font-bold text-slate-900">{tenant.name}</p>
                      <p className="mt-0.5 text-[11px] font-mono text-slate-500">{tenant.school_code || tenant.id}</p>
                    </td>
                    <td className="py-3 px-3.5">
                      <a
                        href={portalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-mono font-semibold text-blue-600 hover:underline"
                      >
                        {tenant.domain || 'tanpa domain'}
                        <ExternalLink size={11} />
                      </a>
                    </td>
                    <td className="py-3 px-3.5">
                      <p className="font-semibold text-slate-800">{tenant.initial_admin?.name || 'Administrator'}</p>
                      <p className="text-[11px] text-slate-500">{tenant.initial_admin?.email || '—'}</p>
                    </td>
                    <td className="py-3 px-3.5">
                      <span className="font-semibold text-slate-800">{tenant.plan?.name ?? 'Kustom'}</span>
                      <p className="text-[10px] text-slate-400">
                        {tenant.plan ? `${currency(tenant.plan.price_yearly)}/thn` : '—'}
                      </p>
                    </td>
                    <td className="py-3 px-3.5">
                      <select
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
                      </select>
                    </td>
                    <td className="py-3 px-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => onTriggerCreateInvoice(tenant)}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition"
                        >
                          + Tagihan
                        </button>
                        <button
                          onClick={() => onOpenBillingModal(tenant)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                        >
                          Billing
                        </button>
                        <a
                          href={portalUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition"
                        >
                          <span>Buka Portal</span>
                          <ExternalLink size={11} />
                        </a>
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
          <span>Halaman {meta.current_page} dari {meta.last_page} ({meta.total} sekolah)</span>
          <div className="flex gap-1.5">
            <button
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold disabled:opacity-40 hover:bg-slate-50"
            >
              <ChevronLeft size={13} /> Sebelumnya
            </button>
            <button
              disabled={page >= meta.last_page}
              onClick={() => setPage(page + 1)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold disabled:opacity-40 hover:bg-slate-50"
            >
              Berikutnya <ChevronRight size={13} />
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

/** 3. Masa Trial View (Dedicated Trials Monitoring) */
function TrialsManagementView({
  tenants,
  loading,
  onExtendTrial,
  onOpenBillingModal,
  onTriggerCreateInvoice,
}: {
  tenants: ManagedTenant[]
  loading: boolean
  onExtendTrial: (t: ManagedTenant, days?: number) => void
  onOpenBillingModal: (t: ManagedTenant) => void
  onTriggerCreateInvoice: (t: ManagedTenant) => void
}) {
  return (
    <div className="space-y-4">
      {/* Metrics Banner */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-4">
          <div className="flex items-center gap-2 text-blue-900 font-semibold text-xs">
            <Sparkles size={16} className="text-blue-600" />
            <span>Sekolah dalam Masa Percobaan</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-blue-900">{tenants.length}</p>
          <p className="mt-0.5 text-[11px] text-blue-700">Fokus konversi ke paket berbayar tahunan</p>
        </div>
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4">
          <div className="flex items-center gap-2 text-indigo-900 font-semibold text-xs">
            <Clock size={16} className="text-indigo-600" />
            <span>Trial Berakhir ≤ 7 Hari</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-indigo-900">
            {tenants.filter(t => {
              if (!t.subscription?.ends_at) return false
              const diff = new Date(t.subscription.ends_at).getTime() - Date.now()
              return diff > 0 && diff <= 7 * 86400000
            }).length}
          </p>
          <p className="mt-0.5 text-[11px] text-indigo-700">Perlu tindak lanjut / kirim invoice</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
          <div className="flex items-center gap-2 text-emerald-900 font-semibold text-xs">
            <BadgeDollarSign size={16} className="text-emerald-600" />
            <span>Potensi Nilai Konversi</span>
          </div>
          <p className="mt-2 text-2xl font-bold text-emerald-900">
            {currency(tenants.reduce((sum, t) => sum + (t.plan?.price_yearly || 12000000), 0))}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700">Estimasi pipeline konversi awal</p>
        </div>
      </div>

      {/* Trial Schools Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="border-b border-slate-100 pb-3 mb-4">
          <h3 className="text-sm font-bold text-slate-800">Daftar Sekolah Masa Trial</h3>
          <p className="text-[11px] text-slate-400">Pantau sisa hari trial, hubungi penanggung jawab, atau perpanjang masa percobaan.</p>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Memuat data trial...</div>
        ) : tenants.length === 0 ? (
          <div className="rounded-xl bg-slate-50 py-12 text-center text-xs text-slate-500">
            Tidak ada sekolah yang sedang dalam masa trial. Semua sekolah telah aktif atau selesai masa percobaan.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="py-2.5 px-3.5">Sekolah / Subdomain</th>
                  <th className="py-2.5 px-3.5">Mulai Trial</th>
                  <th className="py-2.5 px-3.5">Batas Akhir Trial</th>
                  <th className="py-2.5 px-3.5">Sisa Waktu</th>
                  <th className="py-2.5 px-3.5">Kontak PIC Sekolah</th>
                  <th className="py-2.5 px-3.5 text-right">Aksi Konversi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tenants.map(tenant => {
                  const endsAt = tenant.subscription?.ends_at ? new Date(tenant.subscription.ends_at) : null
                  const daysLeft = endsAt ? Math.ceil((endsAt.getTime() - Date.now()) / (1000 * 3600 * 24)) : 0
                  const isExpiringSoon = daysLeft <= 3

                  return (
                    <tr key={tenant.id} className="hover:bg-slate-50/60 transition">
                      <td className="py-3 px-3.5">
                        <p className="font-bold text-slate-900">{tenant.name}</p>
                        <p className="mt-0.5 text-[11px] font-mono text-blue-600">{tenant.domain}</p>
                      </td>
                      <td className="py-3 px-3.5 text-slate-600 font-mono">
                        {tenant.subscription?.starts_at || '—'}
                      </td>
                      <td className="py-3 px-3.5 text-slate-900 font-semibold font-mono">
                        {tenant.subscription?.ends_at || '—'}
                      </td>
                      <td className="py-3 px-3.5">
                        <span
                          className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                            isExpiringSoon
                              ? 'bg-rose-100 text-rose-800 animate-pulse'
                              : 'bg-blue-100 text-blue-800'
                          }`}
                        >
                          {daysLeft > 0 ? `Sisa ${daysLeft} Hari` : 'Trial Habis Hari Ini'}
                        </span>
                      </td>
                      <td className="py-3 px-3.5">
                        <p className="font-semibold text-slate-800">{tenant.initial_admin?.name || 'Admin Sekolah'}</p>
                        <p className="text-[11px] text-slate-500">{tenant.initial_admin?.email || '—'}</p>
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => onTriggerCreateInvoice(tenant)}
                            className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition"
                          >
                            + Buat Tagihan
                          </button>
                          <button
                            onClick={() => onExtendTrial(tenant, 7)}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                          >
                            +7 Hari Trial
                          </button>
                          <a
                            href={getTenantPortalUrl(tenant)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-200 transition"
                          >
                            <span>Buka</span>
                            <ExternalLink size={10} />
                          </a>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

/** 4. Akan Kedaluwarsa View (Renewal Pipeline) */
function ExpiringRenewalView({
  tenants,
  loading,
  onTriggerCreateInvoice,
  onOpenBillingModal,
}: {
  tenants: ManagedTenant[]
  loading: boolean
  onTriggerCreateInvoice: (t: ManagedTenant) => void
  onOpenBillingModal: (t: ManagedTenant) => void
}) {
  return (
    <div className="space-y-4">
      {/* Alert Notice */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
        <div className="flex items-center gap-2 font-bold">
          <CalendarClock size={16} className="text-amber-600" />
          <span>Pipeline Renewal Langganan Sekolah (Jatuh Tempo ≤ 30 Hari)</span>
        </div>
        <p className="mt-1 text-amber-800 leading-relaxed">
          Sekolah di bawah ini memerlukan penagihan perpanjangan kontrak tahunan. Gunakan tombol <strong>"Generate Tagihan Renewal"</strong> untuk menerbitkan invoice resmi dan mengirimkan template rincian pembayaran ke bendahara sekolah.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="border-b border-slate-100 pb-3 mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-800">Daftar Tenant Jatuh Tempo & Masa Tenggang</h3>
            <p className="text-[11px] text-slate-400">Total {tenants.length} sekolah perlu renewal kontrak.</p>
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Memuat data renewal...</div>
        ) : tenants.length === 0 ? (
          <div className="rounded-xl bg-slate-50 py-12 text-center text-xs text-slate-500">
            Tidak ada sekolah yang akan kedaluwarsa dalam 30 hari ke depan. Semua langganan tenant aman.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[950px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="py-2.5 px-3.5">Sekolah & Subdomain</th>
                  <th className="py-2.5 px-3.5">Paket Saat Ini</th>
                  <th className="py-2.5 px-3.5">Tanggal Berakhir</th>
                  <th className="py-2.5 px-3.5">Batas Grace Period</th>
                  <th className="py-2.5 px-3.5">Hitung Mundur</th>
                  <th className="py-2.5 px-3.5 text-right">Aksi Penagihan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tenants.map(tenant => {
                  const endsAt = tenant.subscription?.ends_at ? new Date(tenant.subscription.ends_at) : null
                  const daysLeft = endsAt ? Math.ceil((endsAt.getTime() - Date.now()) / (1000 * 3600 * 24)) : 0

                  return (
                    <tr key={tenant.id} className="hover:bg-slate-50/60 transition">
                      <td className="py-3 px-3.5">
                        <p className="font-bold text-slate-900">{tenant.name}</p>
                        <p className="text-[11px] font-mono text-blue-600">{tenant.domain}</p>
                      </td>
                      <td className="py-3 px-3.5">
                        <p className="font-semibold text-slate-800">{tenant.plan?.name ?? 'Paket Standar'}</p>
                        <p className="text-[10px] text-slate-400">
                          {tenant.plan ? currency(tenant.plan.price_yearly) + '/thn' : '—'}
                        </p>
                      </td>
                      <td className="py-3 px-3.5 font-mono font-semibold text-slate-800">
                        {tenant.subscription?.ends_at || '—'}
                      </td>
                      <td className="py-3 px-3.5 font-mono text-slate-500">
                        {tenant.subscription?.grace_period_ends_at || '—'}
                      </td>
                      <td className="py-3 px-3.5">
                        <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                          {daysLeft > 0 ? `${daysLeft} Hari Lagi` : 'Jatuh Tempo Lewat'}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => onTriggerCreateInvoice(tenant)}
                            className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition"
                          >
                            + Tagihan Renewal
                          </button>
                          <button
                            onClick={() => onOpenBillingModal(tenant)}
                            className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                          >
                            Perpanjang Manual
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

/** 5. Kedaluwarsa & Suspended View */
function ExpiredSuspendedView({
  tenants,
  loading,
  onStatusChange,
  onTriggerCreateInvoice,
  onOpenBillingModal,
}: {
  tenants: ManagedTenant[]
  loading: boolean
  onStatusChange: (t: ManagedTenant, s: string) => void
  onTriggerCreateInvoice: (t: ManagedTenant) => void
  onOpenBillingModal: (t: ManagedTenant) => void
}) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 text-xs text-red-900">
        <div className="flex items-center gap-2 font-bold">
          <AlertTriangle size={16} className="text-red-600" />
          <span>Tenant Kedaluwarsa, Suspended, atau Melewati Grace Period</span>
        </div>
        <p className="mt-1 text-red-800 leading-relaxed">
          Sekolah dalam daftar ini dibatasi hak akses login-nya ke portal. Superadmin dapat menerbitkan tagihan reaktivasi, memperpanjang grace period, atau mengaktifkan kembali akun setelah konfirmasi pembayaran diterima.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="border-b border-slate-100 pb-3 mb-4">
          <h3 className="text-sm font-bold text-slate-800">Daftar Akun Dibekukan / Suspended</h3>
          <p className="text-[11px] text-slate-400">Total {tenants.length} tenant ditangguhkan.</p>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Memuat data...</div>
        ) : tenants.length === 0 ? (
          <div className="rounded-xl bg-slate-50 py-12 text-center text-xs text-slate-500">
            Tidak ada tenant yang sedang berstatus suspended atau expired.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="py-2.5 px-3.5">Nama Sekolah</th>
                  <th className="py-2.5 px-3.5">Subdomain</th>
                  <th className="py-2.5 px-3.5">Tanggal Kedaluwarsa</th>
                  <th className="py-2.5 px-3.5">Status Pembekuan</th>
                  <th className="py-2.5 px-3.5 text-right">Aksi Reaktivasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tenants.map(tenant => (
                  <tr key={tenant.id} className="hover:bg-slate-50/60 transition">
                    <td className="py-3 px-3.5">
                      <p className="font-bold text-slate-900">{tenant.name}</p>
                      <p className="text-[11px] text-slate-500">{tenant.initial_admin?.email || '—'}</p>
                    </td>
                    <td className="py-3 px-3.5 font-mono text-slate-600">
                      {tenant.domain || tenant.id}
                    </td>
                    <td className="py-3 px-3.5 font-mono text-slate-800">
                      {tenant.subscription?.ends_at || '—'}
                    </td>
                    <td className="py-3 px-3.5">
                      <span className="rounded bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-800">
                        {tenant.status.toUpperCase()}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => onStatusChange(tenant, 'active')}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition"
                        >
                          Buka Suspensi (Aktifkan)
                        </button>
                        <button
                          onClick={() => onTriggerCreateInvoice(tenant)}
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                        >
                          + Tagihan Reaktivasi
                        </button>
                        <button
                          onClick={() => onOpenBillingModal(tenant)}
                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                        >
                          Atur Grace
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}

/** 6. Dedicated Billing & Penagihan View */
function BillingInvoicesView({
  invoices,
  meta,
  tenants,
  loading,
  search,
  status,
  page,
  setSearch,
  setStatus,
  setPage,
  onTriggerCreateInvoice,
  onViewInvoice,
  onMarkPaid,
  onDeleteInvoice,
  onCopyWhatsApp,
  copiedInvoiceId,
  overview,
}: {
  invoices: TenantInvoice[]
  meta: TenantListMeta | null
  tenants: ManagedTenant[]
  loading: boolean
  search: string
  status: string
  page: number
  setSearch: (v: string) => void
  setStatus: (v: string) => void
  setPage: (v: number) => void
  onTriggerCreateInvoice: () => void
  onViewInvoice: (inv: TenantInvoice) => void
  onMarkPaid: (inv: TenantInvoice) => void
  onDeleteInvoice: (inv: TenantInvoice) => void
  onCopyWhatsApp: (inv: TenantInvoice) => void
  copiedInvoiceId: number | null
  overview: SuperAdminOverview | null
}) {
  const unpaidCount = invoices.filter(i => i.status === 'unpaid').length
  const paidCount = invoices.filter(i => i.status === 'paid').length
  const overdueCount = invoices.filter(i => {
    if (i.status === 'paid') return false
    return new Date(i.due_date).getTime() < Date.now()
  }).length

  return (
    <div className="space-y-4">
      {/* Financial Overview Cards */}
      <div className="grid gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">ARR Kontrak Aktif</p>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {currency(overview?.annual_recurring_revenue ?? 0)}
          </p>
          <p className="mt-0.5 text-[10px] text-slate-400">Estimasi nilai tahunan berjalan</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">Menunggu Pembayaran</p>
          <p className="mt-1 text-xl font-bold text-amber-900">{unpaidCount} Tagihan</p>
          <p className="mt-0.5 text-[10px] text-amber-600">Perlu konfirmasi pembayaran</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Tagihan Lunas</p>
          <p className="mt-1 text-xl font-bold text-emerald-900">{paidCount} Tagihan</p>
          <p className="mt-0.5 text-[10px] text-emerald-600">Tercatat lunas di sistem</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-semibold text-rose-700 uppercase tracking-wider">Jatuh Tempo Lewat</p>
          <p className="mt-1 text-xl font-bold text-rose-900">{overdueCount} Tagihan</p>
          <p className="mt-0.5 text-[10px] text-rose-600">Melewati tanggal jatuh tempo</p>
        </div>
      </div>

      {/* Main Billing Table Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-800">Daftar Tagihan & Riwayat Invoice Tenant</h3>
            <p className="text-xs text-slate-400">
              Kelola penagihan langganan tahunan, kirim invoice via WhatsApp/Email, dan perpanjang masa aktif tenant secara otomatis.
            </p>
          </div>
          <button
            onClick={onTriggerCreateInvoice}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 transition"
          >
            <DollarSign size={14} />
            <span>+ Generate Tagihan Baru</span>
          </button>
        </div>

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-100 pb-2">
          {[
            { id: '', label: 'Semua Status' },
            { id: 'unpaid', label: `Menunggu Pembayaran (${unpaidCount})` },
            { id: 'paid', label: `Lunas (${paidCount})` },
            { id: 'overdue', label: `Jatuh Tempo (${overdueCount})` },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setStatus(tab.id)}
              className={`rounded-lg px-3 py-1 text-xs font-semibold transition ${
                status === tab.id
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search */}
        <div className="relative max-w-md">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            className={`${inputClass} pl-9`}
            placeholder="Cari nomor invoice, nama sekolah, deskripsi..."
          />
        </div>

        {/* Invoices Table */}
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-400">Memuat data invoice...</div>
        ) : invoices.length === 0 ? (
          <div className="rounded-xl bg-slate-50 py-12 text-center text-xs text-slate-500">
            <p className="font-semibold text-slate-700">Belum ada invoice yang sesuai.</p>
            <p className="mt-1 text-slate-400">Klik tombol "Generate Tagihan Baru" di atas untuk membuat invoice baru untuk sekolah.</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full min-w-[980px] text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold text-slate-600">
                <tr>
                  <th className="py-2.5 px-3.5">No. Invoice & Tanggal</th>
                  <th className="py-2.5 px-3.5">Sekolah / Tenant</th>
                  <th className="py-2.5 px-3.5">Perihal & Periode</th>
                  <th className="py-2.5 px-3.5">Batas Jatuh Tempo</th>
                  <th className="py-2.5 px-3.5">Total Tagihan</th>
                  <th className="py-2.5 px-3.5">Status Pembayaran</th>
                  <th className="py-2.5 px-3.5 text-right">Aksi Penagihan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map(inv => {
                  const isPaid = inv.status === 'paid'

                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/60 transition">
                      <td className="py-3 px-3.5">
                        <span className="font-mono font-bold text-slate-900">{inv.invoice_number}</span>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {new Date(inv.created_at).toLocaleDateString('id-ID')}
                        </p>
                      </td>
                      <td className="py-3 px-3.5">
                        <p className="font-bold text-slate-800">{inv.tenant?.name || inv.tenant_id}</p>
                        <p className="text-[11px] font-mono text-slate-500">{inv.tenant_id}</p>
                      </td>
                      <td className="py-3 px-3.5">
                        <p className="font-semibold text-slate-800">{inv.title}</p>
                        <p className="text-[10px] text-slate-500">
                          {inv.period_start && inv.period_end ? `${inv.period_start} s/d ${inv.period_end}` : 'Langganan Tahunan'}
                        </p>
                      </td>
                      <td className="py-3 px-3.5 font-mono text-slate-700">
                        {inv.due_date}
                      </td>
                      <td className="py-3 px-3.5 font-bold text-slate-900">
                        {currency(inv.amount)}
                      </td>
                      <td className="py-3 px-3.5">
                        <InvoiceStatusBadge status={inv.status} />
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            onClick={() => onViewInvoice(inv)}
                            title="Lihat & Cetak Invoice Resmi"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
                          >
                            <FileText size={12} className="text-blue-600" />
                            <span>Lihat</span>
                          </button>

                          <button
                            onClick={() => onCopyWhatsApp(inv)}
                            title="Salin Rincian Pesan WhatsApp Siap Kirim"
                            className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition"
                          >
                            <Share2 size={12} />
                            <span>{copiedInvoiceId === inv.id ? 'Tersalin!' : 'Kirim WA'}</span>
                          </button>

                          {!isPaid && (
                            <button
                              onClick={() => onMarkPaid(inv)}
                              title="Tandai Invoice Lunas & Aktifkan Tenant"
                              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white shadow-xs hover:bg-emerald-700 transition"
                            >
                              Tandai Lunas
                            </button>
                          )}

                          <button
                            onClick={() => onDeleteInvoice(inv)}
                            title="Hapus Invoice"
                            className="rounded-lg p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 transition"
                          >
                            <Trash2 size={13} />
                          </button>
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
            <span>Halaman {meta.current_page} dari {meta.last_page} ({meta.total} tagihan)</span>
            <div className="flex gap-1.5">
              <button
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold disabled:opacity-40 hover:bg-slate-50"
              >
                <ChevronLeft size={13} /> Sebelumnya
              </button>
              <button
                disabled={page >= meta.last_page}
                onClick={() => setPage(page + 1)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 font-semibold disabled:opacity-40 hover:bg-slate-50"
              >
                Berikutnya <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}

/** Invoice Detail & Printable Modal */
function InvoiceDetailModal({
  invoice,
  onClose,
  onMarkPaid,
  onCopyWhatsApp,
  isCopied,
}: {
  invoice: TenantInvoice
  onClose: () => void
  onMarkPaid: () => void
  onCopyWhatsApp: () => void
  isCopied: boolean
}) {
  const isPaid = invoice.status === 'paid'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm" onMouseDown={onClose}>
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
        onMouseDown={e => e.stopPropagation()}
      >
        {/* Top Control Bar */}
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <span className="font-mono text-xs font-bold text-slate-500">INVOICE PREVIEW</span>
            <InvoiceStatusBadge status={invoice.status} />
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => window.print()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              <Printer size={13} />
              <span>Cetak / PDF</span>
            </button>
            <button
              onClick={onCopyWhatsApp}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-bold text-emerald-800 hover:bg-emerald-100 transition"
            >
              <Share2 size={13} />
              <span>{isCopied ? 'Tersalin ke Clipboard!' : 'Salin Pesan WA'}</span>
            </button>
            <button onClick={onClose} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
              <X size={17} />
            </button>
          </div>
        </div>

        {/* Printable Invoice Sheet */}
        <div className="mt-5 rounded-xl border border-slate-200 p-6 bg-white text-slate-800" id="printable-invoice">
          {/* Header */}
          <div className="flex items-start justify-between border-b border-slate-200 pb-5">
            <div>
              <div className="flex items-center gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-lg bg-blue-600 text-white font-bold">
                  aE
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900 leading-none">appleEdu Platform</h2>
                  <p className="text-[10px] text-slate-500">PT AppleEdu Teknologi Indonesia</p>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-slate-500">
                Layanan Sistem Manajemen Sekolah & Portal Akademik Multi-Tenant
              </p>
            </div>
            <div className="text-right">
              <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 uppercase">
                FAKTUR PENAGIHAN
              </span>
              <p className="mt-1 font-mono text-sm font-bold text-slate-900">{invoice.invoice_number}</p>
              <p className="text-[11px] text-slate-500">
                Terbit: {new Date(invoice.created_at).toLocaleDateString('id-ID')}
              </p>
              <p className="text-[11px] font-semibold text-rose-600">
                Jatuh Tempo: {invoice.due_date}
              </p>
            </div>
          </div>

          {/* Billed To */}
          <div className="mt-5 grid grid-cols-2 gap-4 text-xs">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Ditagihkan Kepada:</p>
              <p className="mt-1 font-bold text-slate-900 text-sm">{invoice.tenant?.name || 'Sekolah Terdaftar'}</p>
              <p className="text-slate-600">Kode: {invoice.tenant?.school_code || invoice.tenant_id}</p>
              <p className="text-slate-500">Sistem: {invoice.tenant_id}.appleedu.id</p>
            </div>
            <div className="text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Status Pembayaran:</p>
              <div className="mt-1">
                <InvoiceStatusBadge status={invoice.status} />
              </div>
              {invoice.paid_at && (
                <p className="mt-1 text-[11px] text-emerald-700 font-semibold">
                  Dibayar pada: {new Date(invoice.paid_at).toLocaleDateString('id-ID')}
                </p>
              )}
            </div>
          </div>

          {/* Line Items Table */}
          <div className="mt-5 overflow-hidden rounded-lg border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <tr>
                  <th className="py-2.5 px-3">Deskripsi Layanan</th>
                  <th className="py-2.5 px-3">Periode</th>
                  <th className="py-2.5 px-3 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-3 px-3">
                    <p className="font-bold text-slate-900">{invoice.title}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {invoice.plan?.name ? `Paket: ${invoice.plan.name}` : 'Langganan Layanan Terpusat'}
                    </p>
                  </td>
                  <td className="py-3 px-3 text-slate-600">
                    {invoice.period_start && invoice.period_end
                      ? `${invoice.period_start} s/d ${invoice.period_end}`
                      : '1 Tahun Penuh'}
                  </td>
                  <td className="py-3 px-3 text-right font-bold text-slate-900">
                    {currency(invoice.amount)}
                  </td>
                </tr>
              </tbody>
              <tfoot className="bg-slate-50/80 border-t border-slate-200 font-semibold">
                <tr>
                  <td colSpan={2} className="py-3 px-3 text-right text-slate-700">Total Pembayaran:</td>
                  <td className="py-3 px-3 text-right font-bold text-sm text-blue-700">
                    {currency(invoice.amount)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Payment Instructions & Notes */}
          <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <p className="font-bold text-slate-800">Petunjuk Pembayaran Transfer Bank:</p>
            <p className="mt-0.5 text-slate-600 font-mono">
              {invoice.payment_method || 'Bank BCA: 800-1234-567 a.n. PT AppleEdu Teknologi Indonesia'}
            </p>
            {invoice.notes && (
              <p className="mt-2 text-[11px] text-slate-500 border-t border-slate-200/60 pt-2">
                Catatan: {invoice.notes}
              </p>
            )}
          </div>
        </div>

        {/* Modal Actions */}
        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Tutup
          </button>
          {!isPaid && (
            <button
              onClick={onMarkPaid}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 transition"
            >
              <CheckCircle2 size={14} />
              <span>Tandai Lunas Sekarang</span>
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

/** 7. Plan Management Section */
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

function InvoiceStatusBadge({ status }: { status: string }) {
  if (status === 'paid') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800 border border-emerald-300">
        <CheckCircle2 size={10} />
        <span>LUNAS</span>
      </span>
    )
  }
  if (status === 'overdue') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800 border border-rose-300">
        <AlertTriangle size={10} />
        <span>JATUH TEMPO</span>
      </span>
    )
  }
  if (status === 'cancelled') {
    return (
      <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-600 border border-slate-300">
        DIBATALKAN
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800 border border-amber-300">
      <Clock size={10} />
      <span>MENUNGGU PEMBAYARAN</span>
    </span>
  )
}
