import { useState, useEffect, useRef } from 'react'
import {
  Bell, CalendarClock, Check, CheckCircle2, ChevronRight, Clock,
  ExternalLink, FileText, KeyRound, Sparkles, Users, X, AlertCircle, XCircle
} from 'lucide-react'
import type { ManagedTenant, SuperAdminOverview } from './api'

export interface ReminderItem {
  id: string
  type: 'trial' | 'expiring' | 'expired' | 'failed' | 'quota'
  title: string
  subtitle: string
  dateLabel?: string
  tenant: ManagedTenant
}

interface NotificationCenterProps {
  overview: SuperAdminOverview | null
  tenants: ManagedTenant[]
  onSelectView: (view: any) => void
  onOpenEditTenant: (tenant: ManagedTenant) => void
  onOpenInvoiceTenant: (tenant: ManagedTenant) => void
  onOpenDetailTenant: (tenant: ManagedTenant) => void
}

export function NotificationCenter({
  overview,
  tenants,
  onSelectView,
  onOpenEditTenant,
  onOpenInvoiceTenant,
  onOpenDetailTenant,
}: NotificationCenterProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<'all' | 'trial' | 'expiring' | 'expired' | 'quota'>('all')
  const [dismissedIds, setDismissedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem('appleedu_dismissed_notifications') || '[]')
    } catch {
      return []
    }
  })

  const popoverRef = useRef<HTMLDivElement>(null)

  // Close on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isOpen])

  // Build Reminders List
  const reminders: ReminderItem[] = []

  tenants.forEach(tenant => {
    // 1. Trial reminder
    if (tenant.status === 'trial') {
      reminders.push({
        id: `trial-${tenant.id}`,
        type: 'trial',
        title: tenant.name,
        subtitle: `Tenant dalam periode evaluasi / masa trial gratis (${tenant.domain || 'tanpa domain'}). Butuh tindak lanjut aktivasi paket berbayar.`,
        dateLabel: 'Masa Trial',
        tenant,
      })
    }

    // 2. Expiring / Renewal reminder (ends within 30 days)
    const endsAt = tenant.subscription?.ends_at
    const isExpiring = tenant.billing_status === 'expiring' || (
      endsAt &&
      new Date(endsAt).getTime() - Date.now() <= 30 * 86400000 &&
      new Date(endsAt).getTime() >= Date.now()
    )

    if (isExpiring && tenant.status !== 'trial') {
      const daysLeft = endsAt
        ? Math.max(0, Math.ceil((new Date(endsAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24)))
        : 0

      reminders.push({
        id: `expiring-${tenant.id}`,
        type: 'expiring',
        title: tenant.name,
        subtitle: `Masa aktif segera berakhir pada ${endsAt || '—'}. Siapkan dan kirim invoice perpanjangan.`,
        dateLabel: daysLeft === 0 ? 'Hari ini' : `Sisa ${daysLeft} hari`,
        tenant,
      })
    }

    // 3. Expired reminder
    if (tenant.billing_status === 'expired' || tenant.status === 'expired') {
      reminders.push({
        id: `expired-${tenant.id}`,
        type: 'expired',
        title: tenant.name,
        subtitle: `Masa aktif langganan telah berakhir (${tenant.subscription?.ends_at || '—'}). Layanan tenant tertangguhkan.`,
        dateLabel: 'Kedaluwarsa',
        tenant,
      })
    }

    // 4. Failed provisioning
    if (tenant.status === 'failed') {
      reminders.push({
        id: `failed-${tenant.id}`,
        type: 'failed',
        title: tenant.name,
        subtitle: 'Provisi sistem database atau konfigurasi tenant gagal dibuat. Perlu dilakukan provisi ulang.',
        dateLabel: 'Gagal Provisi',
        tenant,
      })
    }

    // 5. Quota usage >= 90%
    if (tenant.metrics && tenant.metrics.students > 0 && tenant.metrics.max_students > 0) {
      const ratio = tenant.metrics.students / tenant.metrics.max_students
      if (ratio >= 0.9) {
        const pct = Math.round(ratio * 100)
        reminders.push({
          id: `quota-${tenant.id}`,
          type: 'quota',
          title: tenant.name,
          subtitle: `Kuota akun siswa telah mencapai ${tenant.metrics.students} dari ${tenant.metrics.max_students} user (${pct}%). Sarankan upgrade paket.`,
          dateLabel: `${pct}% Kuota Terpakai`,
          tenant,
        })
      }
    }
  })

  // Filter out dismissed notifications
  const activeReminders = reminders.filter(r => !dismissedIds.includes(r.id))

  // Filter by active Tab
  const filteredReminders = activeReminders.filter(item => {
    if (activeTab === 'all') return true
    return item.type === activeTab
  })

  const totalCount = activeReminders.length

  function dismissAll() {
    const allIds = reminders.map(r => r.id)
    setDismissedIds(allIds)
    try {
      localStorage.setItem('appleedu_dismissed_notifications', JSON.stringify(allIds))
    } catch {
      // ignore
    }
  }

  function dismissOne(id: string) {
    const next = [...dismissedIds, id]
    setDismissedIds(next)
    try {
      localStorage.setItem('appleedu_dismissed_notifications', JSON.stringify(next))
    } catch {
      // ignore
    }
  }

  return (
    <div className="relative" ref={popoverRef}>
      {/* Bell Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Notifikasi & Reminder"
        aria-expanded={isOpen}
        className={`relative rounded-xl border p-2 transition ${
          isOpen
            ? 'border-blue-200 bg-blue-50 text-blue-600 shadow-sm'
            : 'border-transparent text-slate-500 hover:border-slate-200 hover:bg-slate-50 hover:text-slate-800'
        }`}
        title="Pengingat Aktivasi, Perpanjangan, & Status Tenant"
      >
        <Bell size={18} />
        {totalCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500 px-1 text-[10px] font-bold text-white shadow-sm ring-2 ring-white">
            {totalCount > 99 ? '99+' : totalCount}
          </span>
        )}
      </button>

      {/* Popover Dropdown */}
      {isOpen && (
        <div className="absolute right-0 top-full mt-2 z-50 w-[350px] sm:w-[420px] rounded-2xl border border-slate-200 bg-white shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/80 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-blue-50 text-blue-600">
                <Bell size={15} />
              </span>
              <div>
                <h3 className="text-xs font-bold text-slate-900">Notifikasi & Reminder</h3>
                <p className="text-[10px] text-slate-500">{totalCount} item butuh perhatian Anda</p>
              </div>
            </div>

            {totalCount > 0 && (
              <button
                type="button"
                onClick={dismissAll}
                className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 hover:underline"
              >
                Tandai semua dibaca
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="flex gap-1 overflow-x-auto border-b border-slate-100 bg-white px-3 py-2 text-[11px] font-semibold text-slate-600">
            <button
              type="button"
              onClick={() => setActiveTab('all')}
              className={`rounded-lg px-2.5 py-1 transition ${
                activeTab === 'all' ? 'bg-blue-50 text-blue-600' : 'hover:bg-slate-50'
              }`}
            >
              Semua ({activeReminders.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('trial')}
              className={`rounded-lg px-2.5 py-1 transition ${
                activeTab === 'trial' ? 'bg-amber-50 text-amber-700' : 'hover:bg-slate-50'
              }`}
            >
              Aktivasi Trial ({activeReminders.filter(r => r.type === 'trial').length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('expiring')}
              className={`rounded-lg px-2.5 py-1 transition ${
                activeTab === 'expiring' ? 'bg-rose-50 text-rose-700' : 'hover:bg-slate-50'
              }`}
            >
              Perpanjangan ({activeReminders.filter(r => r.type === 'expiring').length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('quota')}
              className={`rounded-lg px-2.5 py-1 transition ${
                activeTab === 'quota' ? 'bg-blue-50 text-blue-700' : 'hover:bg-slate-50'
              }`}
            >
              Kuota ({activeReminders.filter(r => r.type === 'quota').length})
            </button>
          </div>

          {/* List of Reminders */}
          <div className="max-h-[360px] overflow-y-auto divide-y divide-slate-100">
            {filteredReminders.length === 0 ? (
              <div className="py-10 px-4 text-center">
                <span className="inline-grid h-10 w-10 place-items-center rounded-full bg-emerald-50 text-emerald-600 mb-2">
                  <CheckCircle2 size={20} />
                </span>
                <p className="text-xs font-bold text-slate-800">Tidak ada pengingat tertunda</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Semua operasional tenant, masa trial, dan langganan berada dalam status normal.
                </p>
              </div>
            ) : (
              filteredReminders.map(item => {
                const isTrial = item.type === 'trial'
                const isExpiring = item.type === 'expiring'
                const isExpired = item.type === 'expired'
                const isFailed = item.type === 'failed'
                const isQuota = item.type === 'quota'

                return (
                  <div
                    key={item.id}
                    className="group relative p-3.5 transition hover:bg-slate-50/80 flex items-start gap-3"
                  >
                    {/* Icon Column */}
                    <div className="shrink-0 mt-0.5">
                      {isTrial && (
                        <span className="grid h-8 w-8 place-items-center rounded-xl bg-amber-50 text-amber-600">
                          <Sparkles size={16} />
                        </span>
                      )}
                      {isExpiring && (
                        <span className="grid h-8 w-8 place-items-center rounded-xl bg-rose-50 text-rose-600">
                          <CalendarClock size={16} />
                        </span>
                      )}
                      {isExpired && (
                        <span className="grid h-8 w-8 place-items-center rounded-xl bg-red-50 text-red-600">
                          <XCircle size={16} />
                        </span>
                      )}
                      {isFailed && (
                        <span className="grid h-8 w-8 place-items-center rounded-xl bg-red-50 text-red-600">
                          <AlertCircle size={16} />
                        </span>
                      )}
                      {isQuota && (
                        <span className="grid h-8 w-8 place-items-center rounded-xl bg-blue-50 text-blue-600">
                          <Users size={16} />
                        </span>
                      )}
                    </div>

                    {/* Content Column */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <p className="truncate text-xs font-bold text-slate-900">{item.title}</p>
                        {item.dateLabel && (
                          <span
                            className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                              isTrial
                                ? 'bg-amber-100 text-amber-800'
                                : isExpiring
                                  ? 'bg-rose-100 text-rose-800'
                                  : isExpired || isFailed
                                    ? 'bg-red-100 text-red-800'
                                    : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {item.dateLabel}
                          </span>
                        )}
                      </div>

                      <p className="mt-1 text-[11px] leading-relaxed text-slate-600">{item.subtitle}</p>

                      {/* Action Buttons Row */}
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        {isTrial && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setIsOpen(false)
                                onOpenEditTenant(item.tenant)
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-[11px] font-bold text-amber-800 hover:bg-amber-100"
                            >
                              <Sparkles size={12} />
                              Aktivasi Sekarang
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setIsOpen(false)
                                onSelectView('trials')
                              }}
                              className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                            >
                              Lihat di Daftar Trial →
                            </button>
                          </>
                        )}

                        {isExpiring && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setIsOpen(false)
                                onOpenInvoiceTenant(item.tenant)
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100"
                            >
                              <FileText size={12} />
                              Kirim Invoice
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setIsOpen(false)
                                onOpenEditTenant(item.tenant)
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-bold text-blue-800 hover:bg-blue-100"
                            >
                              <CalendarClock size={12} />
                              Perpanjang
                            </button>
                          </>
                        )}

                        {isExpired && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setIsOpen(false)
                                onOpenEditTenant(item.tenant)
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-bold text-blue-800 hover:bg-blue-100"
                            >
                              Reaktivasi
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setIsOpen(false)
                                onOpenInvoiceTenant(item.tenant)
                              }}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:underline"
                            >
                              Invoice Tagihan
                            </button>
                          </>
                        )}

                        {isQuota && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setIsOpen(false)
                                onOpenDetailTenant(item.tenant)
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-50 border border-blue-200 px-2.5 py-1 text-[11px] font-bold text-blue-800 hover:bg-blue-100"
                            >
                              <Users size={12} />
                              Detail Kuota
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setIsOpen(false)
                                onOpenEditTenant(item.tenant)
                              }}
                              className="text-[11px] font-semibold text-slate-600 hover:underline"
                            >
                              Upgrade Paket
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Dismiss Button */}
                    <button
                      type="button"
                      onClick={() => dismissOne(item.id)}
                      className="opacity-0 group-hover:opacity-100 rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600 transition"
                      title="Sembunyikan notifikasi ini"
                    >
                      <X size={13} />
                    </button>
                  </div>
                )
              })
            )}
          </div>

          {/* Quick Shortcuts Footer */}
          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/90 px-4 py-2.5 text-[11px] font-semibold text-slate-600">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false)
                onSelectView('trials')
              }}
              className="hover:text-blue-600 transition"
            >
              Masa Trial ({overview?.trial ?? 0})
            </button>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false)
                onSelectView('expiring')
              }}
              className="hover:text-blue-600 transition"
            >
              Akan Kedaluwarsa ({overview?.expiring ?? 0})
            </button>
            <span className="text-slate-300">·</span>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false)
                onSelectView('billing')
              }}
              className="hover:text-blue-600 transition"
            >
              Billing & Keuangan
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
