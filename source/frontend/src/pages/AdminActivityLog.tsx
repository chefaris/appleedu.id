import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  CheckCircle2,
  CircleHelp,
  ClipboardList,
  Clock,
  Eye,
  FileText,
  Filter,
  KeyRound,
  RefreshCw,
  ScanLine,
  ScrollText,
  Search,
  Shield,
  ShieldAlert,
  User,
  Users,
  X,
} from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import { Badge, Button, Card, Input } from '@/components/ui'
import { apiRequest } from '@/lib/api/client'

export type ActivityLogItem = {
  id: string
  category: 'presensi' | 'tugas' | 'kuis' | 'materi' | 'keamanan' | 'akademik'
  action: string
  title: string
  description: string
  actor: {
    id?: number
    name: string
    role: string
    email?: string
  }
  badge: {
    label: string
    color: string
  }
  timestamp: string
  metadata?: Record<string, any>
}

type ActivityStats = {
  total_today: number
  total_week: number
  presensi_count: number
  tugas_kuis_count: number
  materi_count: number
  keamanan_count: number
}

const CATEGORY_TABS = [
  { id: 'all', label: 'Semua Log', icon: ScrollText },
  { id: 'presensi', label: 'Presensi', icon: ScanLine },
  { id: 'tugas', label: 'Tugas', icon: ClipboardList },
  { id: 'kuis', label: 'Kuis & Ujian', icon: CircleHelp },
  { id: 'materi', label: 'Materi & Kelas', icon: BookOpen },
  { id: 'keamanan', label: 'Keamanan', icon: KeyRound },
  { id: 'akademik', label: 'Pengguna', icon: Users },
] as const

const DATE_OPTIONS = [
  { id: 'all', label: 'Semua Waktu' },
  { id: 'today', label: 'Hari Ini' },
  { id: '7d', label: '7 Hari Terakhir' },
  { id: '30d', label: '30 Hari Terakhir' },
] as const

export default function AdminActivityLog() {
  const [logs, setLogs] = useState<ActivityLogItem[]>([])
  const [stats, setStats] = useState<ActivityStats>({
    total_today: 0,
    total_week: 0,
    presensi_count: 0,
    tugas_kuis_count: 0,
    materi_count: 0,
    keamanan_count: 0,
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Filters
  const [category, setCategory] = useState<string>('all')
  const [dateFilter, setDateFilter] = useState<string>('all')
  const [search, setSearch] = useState<string>('')

  // Detail Modal
  const [selectedLog, setSelectedLog] = useState<ActivityLogItem | null>(null)

  const fetchLogs = async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams()
      if (category !== 'all') params.set('category', category)
      if (dateFilter !== 'all') params.set('date_filter', dateFilter)
      if (search.trim()) params.set('search', search.trim())

      const url = `/admin/activity-logs${params.toString() ? '?' + params.toString() : ''}`
      const res = await apiRequest<{ data: ActivityLogItem[]; stats: ActivityStats }>(url)
      setLogs(res.data || [])
      if (res.stats) setStats(res.stats)
    } catch (err: any) {
      console.error('Failed to fetch activity logs:', err)
      setError(err?.message || 'Gagal memuat log aktivitas.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchLogs()
  }, [category, dateFilter])

  // Real-time client search filter for quick typing response
  const filteredLogs = useMemo(() => {
    if (!search.trim()) return logs
    const q = search.toLowerCase().trim()
    return logs.filter(
      (item) =>
        item.title?.toLowerCase().includes(q) ||
        item.description?.toLowerCase().includes(q) ||
        item.actor?.name?.toLowerCase().includes(q) ||
        item.action?.toLowerCase().includes(q) ||
        item.actor?.email?.toLowerCase().includes(q)
    )
  }, [logs, search])

  const getCategoryTheme = (cat: string) => {
    switch (cat) {
      case 'presensi':
        return {
          bg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          badge: 'bg-emerald-100 text-emerald-800 border-emerald-200',
          dot: 'bg-emerald-500',
          icon: ScanLine,
        }
      case 'tugas':
        return {
          bg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
          badge: 'bg-indigo-100 text-indigo-800 border-indigo-200',
          dot: 'bg-indigo-500',
          icon: ClipboardList,
        }
      case 'kuis':
        return {
          bg: 'bg-purple-50 text-purple-700 border-purple-200',
          badge: 'bg-purple-100 text-purple-800 border-purple-200',
          dot: 'bg-purple-500',
          icon: CircleHelp,
        }
      case 'materi':
        return {
          bg: 'bg-sky-50 text-sky-700 border-sky-200',
          badge: 'bg-sky-100 text-sky-800 border-sky-200',
          dot: 'bg-sky-500',
          icon: BookOpen,
        }
      case 'keamanan':
        return {
          bg: 'bg-amber-50 text-amber-700 border-amber-200',
          badge: 'bg-amber-100 text-amber-800 border-amber-200',
          dot: 'bg-amber-500',
          icon: KeyRound,
        }
      case 'akademik':
      default:
        return {
          bg: 'bg-slate-50 text-slate-700 border-slate-200',
          badge: 'bg-slate-100 text-slate-800 border-slate-200',
          dot: 'bg-slate-500',
          icon: Users,
        }
    }
  }

  const formatDateTime = (iso: string) => {
    try {
      const d = new Date(iso)
      if (isNaN(d.getTime())) return iso
      return d.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
    } catch {
      return iso
    }
  }

  const formatRelativeTime = (iso: string) => {
    try {
      const d = new Date(iso)
      const now = new Date()
      const diffMs = now.getTime() - d.getTime()
      const diffMins = Math.floor(diffMs / (1000 * 60))
      const diffHours = Math.floor(diffMins / 60)
      const diffDays = Math.floor(diffHours / 24)

      if (diffMins < 1) return 'Baru saja'
      if (diffMins < 60) return `${diffMins} menit lalu`
      if (diffHours < 24) return `${diffHours} jam lalu`
      if (diffDays === 1) return 'Kemarin'
      if (diffDays < 7) return `${diffDays} hari lalu`
      return formatDateTime(iso)
    } catch {
      return iso
    }
  }

  const getRoleLabel = (role?: string) => {
    switch (role?.toLowerCase()) {
      case 'teacher':
        return 'Guru'
      case 'student':
        return 'Siswa'
      case 'admin':
        return 'Admin'
      default:
        return role ? role.toUpperCase() : 'User'
    }
  }

  return (
    <AppShell title="Log">
      <div className="space-y-6">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-2.5 bg-blue-50 text-blue-600 border border-blue-100 rounded-xl">
                <ScrollText className="w-5 h-5" />
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Log Aktivitas Sistem
              </h1>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Audit jejak riwayat aktivitas pembelajaran, presensi, penugasan, dan keamanan di seluruh sekolah.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Button
              variant="secondary"
              size="sm"
              onClick={fetchLogs}
              disabled={loading}
              className="gap-2 text-slate-600 hover:text-slate-900"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              Segarkan
            </Button>
          </div>
        </div>

        {/* Stats KPI Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="p-4 border border-slate-200/80 bg-white shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Aktivitas Hari Ini</span>
              <span className="p-1.5 rounded-md bg-blue-50 text-blue-600">
                <Clock className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {stats.total_today}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              {stats.total_week} aktivitas minggu ini
            </div>
          </Card>

          <Card className="p-4 border border-slate-200/80 bg-white shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Presensi</span>
              <span className="p-1.5 rounded-md bg-emerald-50 text-emerald-600">
                <ScanLine className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {stats.presensi_count}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              Sesi & log kehadiran siswa
            </div>
          </Card>

          <Card className="p-4 border border-slate-200/80 bg-white shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Tugas & Kuis</span>
              <span className="p-1.5 rounded-md bg-indigo-50 text-indigo-600">
                <ClipboardList className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {stats.tugas_kuis_count}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              Penugasan, pengumpulan & kuis
            </div>
          </Card>

          <Card className="p-4 border border-slate-200/80 bg-white shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">Materi & Kelas</span>
              <span className="p-1.5 rounded-md bg-sky-50 text-sky-600">
                <BookOpen className="w-4 h-4" />
              </span>
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-900">
              {stats.materi_count}
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              Bahan ajar & kelas digital
            </div>
          </Card>
        </div>

        {/* Filter and Search Bar */}
        <Card className="p-4 border border-slate-200 bg-white shadow-xs space-y-4">
          <div className="flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <Input
                placeholder="Cari aktor, kegiatan, mapel, atau kata kunci..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 pr-8"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Date Filter */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
              <span className="text-xs font-semibold text-slate-500 whitespace-nowrap flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" /> Periode:
              </span>
              <div className="flex rounded-xl border border-slate-200 bg-slate-100 p-0.5 text-xs">
                {DATE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setDateFilter(opt.id)}
                    className={`px-3 py-1.5 rounded-lg font-semibold transition-all ${
                      dateFilter === opt.id
                        ? 'bg-blue-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/60'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Category Pills / Submenu */}
          <div className="flex items-center gap-2 overflow-x-auto pt-3 border-t border-slate-100 text-xs">
            {CATEGORY_TABS.map((tab) => {
              const Icon = tab.icon
              const active = category === tab.id
              return (
                <button
                  key={tab.id}
                  onClick={() => setCategory(tab.id)}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl font-semibold whitespace-nowrap transition-all ${
                    active
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/25 ring-2 ring-blue-600/20'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/90 hover:text-slate-900'
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${active ? 'text-white' : 'text-slate-500'}`} />
                  <span>{tab.label}</span>
                </button>
              )
            })}
          </div>
        </Card>

        {/* Activity Logs Stream */}
        <Card className="flex h-[min(70vh,720px)] min-h-[320px] flex-col overflow-hidden border border-slate-200 bg-white shadow-xs">
          <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4">
            <div className="flex items-center gap-2">
              <ScrollText className="w-4 h-4 text-slate-500" />
              <h2 className="text-sm font-semibold text-slate-900">
                Daftar Riwayat Aktivitas
              </h2>
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 font-medium">
                {filteredLogs.length} entri
              </span>
            </div>
          </div>

          {error && (
            <div className="p-4 m-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div
            className="min-h-0 flex-1 overflow-y-auto overscroll-contain"
            aria-label="Daftar riwayat aktivitas"
          >
            {loading ? (
              <div className="p-12 text-center">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-2" />
                <p className="text-sm text-slate-500">Memuat log aktivitas...</p>
              </div>
            ) : filteredLogs.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
                  <Search className="w-6 h-6" />
                </div>
                <p className="text-sm font-medium text-slate-800">Tidak ada log aktivitas</p>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  {search || category !== 'all' || dateFilter !== 'all'
                    ? 'Tidak ada aktivitas yang sesuai dengan filter pencarian Anda. Coba sesuaikan filter.'
                    : 'Belum ada aktivitas baru yang tercatat pada sistem.'}
                </p>
                {(search || category !== 'all' || dateFilter !== 'all') && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setSearch('')
                      setCategory('all')
                      setDateFilter('all')
                    }}
                    className="mt-2 text-xs"
                  >
                    Reset Semua Filter
                  </Button>
                )}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredLogs.map((item) => {
                const theme = getCategoryTheme(item.category)
                const Icon = theme.icon
                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedLog(item)}
                    className="p-4 hover:bg-slate-50/80 transition-colors cursor-pointer flex flex-col sm:flex-row sm:items-start justify-between gap-3 group"
                  >
                    <div className="flex items-start gap-3">
                      {/* Category Icon */}
                      <div
                        className={`p-2.5 rounded-xl border shrink-0 mt-0.5 ${theme.bg}`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>

                      {/* Content */}
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold text-sm text-slate-900 group-hover:text-blue-600 transition-colors">
                            {item.title}
                          </span>
                          <span
                            className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${theme.badge}`}
                          >
                            {item.badge?.label || item.action}
                          </span>
                        </div>

                        <p className="text-xs text-slate-600 line-clamp-2">
                          {item.description}
                        </p>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 text-[11px] text-slate-500">
                          {/* Actor */}
                          <div className="flex items-center gap-1.5 font-medium text-slate-700">
                            <span className="w-4 h-4 rounded-full bg-slate-200 flex items-center justify-center text-[10px] text-slate-600">
                              <User className="w-2.5 h-2.5" />
                            </span>
                            <span>{item.actor.name}</span>
                            <span className="text-[10px] text-slate-400">
                              ({getRoleLabel(item.actor.role)})
                            </span>
                          </div>

                          {/* Metadata teaser if available */}
                          {item.metadata?.Kelas && (
                            <span className="text-slate-400">
                              • Kelas: <strong className="text-slate-600">{item.metadata.Kelas}</strong>
                            </span>
                          )}
                          {item.metadata?.['Mata Pelajaran'] && (
                            <span className="text-slate-400">
                              • Mapel: <strong className="text-slate-600">{item.metadata['Mata Pelajaran']}</strong>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Time & Action Button */}
                    <div className="flex sm:flex-col items-center sm:items-end justify-between shrink-0 text-right gap-2 sm:pl-4">
                      <div className="space-y-0.5">
                        <div className="text-xs font-medium text-slate-600">
                          {formatRelativeTime(item.timestamp)}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {formatDateTime(item.timestamp)}
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 text-xs px-2 text-slate-500 hover:text-blue-600 group-hover:bg-white"
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedLog(item)
                        }}
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        Detail
                      </Button>
                    </div>
                  </div>
                )
                })}
              </div>
            )}
          </div>
        </Card>

        {/* Log Detail Modal */}
        {selectedLog && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
              {/* Modal Header */}
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`p-2 rounded-lg border ${getCategoryTheme(selectedLog.category).bg}`}
                  >
                    <ScrollText className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900 text-sm">
                      Rincian Log Aktivitas
                    </h3>
                    <p className="text-xs text-slate-500">ID: {selectedLog.id}</p>
                  </div>
                </div>
                <button
                  onClick={() => setSelectedLog(null)}
                  className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                {/* Title & Action */}
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${
                        getCategoryTheme(selectedLog.category).badge
                      }`}
                    >
                      {selectedLog.badge?.label || selectedLog.action}
                    </span>
                    <span className="text-xs text-slate-400 capitalize">
                      Modul: {selectedLog.category}
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-slate-900">
                    {selectedLog.title}
                  </h4>
                  <p className="mt-1 text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100">
                    {selectedLog.description}
                  </p>
                </div>

                {/* Actor Card */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                  <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                    Aktor / Pelaku
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-semibold text-sm text-slate-900">
                        {selectedLog.actor.name}
                      </div>
                      <div className="text-xs text-slate-500">
                        {selectedLog.actor.email || 'Tanpa email terlampir'}
                      </div>
                    </div>
                    <span className="text-xs font-medium px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-700">
                      {getRoleLabel(selectedLog.actor.role)}
                    </span>
                  </div>
                </div>

                {/* Time Info */}
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="text-slate-400 mb-0.5">Waktu Lengkap</div>
                    <div className="font-semibold text-slate-800">
                      {formatDateTime(selectedLog.timestamp)}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="text-slate-400 mb-0.5">Relatif</div>
                    <div className="font-semibold text-slate-800">
                      {formatRelativeTime(selectedLog.timestamp)}
                    </div>
                  </div>
                </div>

                {/* Additional Metadata */}
                {selectedLog.metadata && Object.keys(selectedLog.metadata).length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-700">
                      Informasi Tambahan Modul
                    </div>
                    <div className="rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs overflow-hidden">
                      {Object.entries(selectedLog.metadata).map(([key, val]) => (
                        <div
                          key={key}
                          className="px-3.5 py-2 flex items-center justify-between bg-white hover:bg-slate-50"
                        >
                          <span className="text-slate-500 font-medium">{key}</span>
                          <span className="text-slate-900 font-semibold">{String(val ?? '-')}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex justify-end">
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => setSelectedLog(null)}
                >
                  Tutup
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  )
}
