import { useEffect, useMemo, useState } from 'react'
import {
  Download,
  Eye,
  LoaderCircle,
  Printer,
  Search,
  X,
} from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import { Button, Card } from '@/components/ui'
import { apiRequest } from '@/lib/api/client'
import { useTenant } from '@/TenantContext'

type Summary = {
  records: number
  present: number
  late: number
  sick: number
  permission: number
  absent: number
  dispensation: number
  presence_rate?: number
}

type ClassItem = {
  id: number
  name: string
  grade_level: number
}

type ClassSummary = {
  id: number
  name: string
  grade_level: number
  total_students: number
  records: number
  present: number
  late: number
  absent: number
  sick: number
  permission: number
  dispensation?: number
  presence_rate: number
}

type AtRiskStudent = {
  id: number
  name: string
  username: string
  class_name: string
  absent_count: number
  late_count: number
}

type SessionItem = {
  id: number
  title: string
  status: string
  opens_at: string
  closes_at?: string
  records_count: number
  creator?: { id: number; name: string }
  classroom?: {
    title: string
    teaching_assignment?: {
      class_group?: { id: number; name: string }
      subject?: { id: number; code: string; name: string }
    }
  }
}

type Payload = {
  period: string
  selected_class_id: number | null
  all_classes: ClassItem[]
  selected: Summary
  overall: Summary
  today: Summary
  month: Summary
  week?: Summary
  sessions_total: number
  classes: ClassSummary[]
  at_risk_students: AtRiskStudent[]
  latest_sessions: SessionItem[]
}

type SessionDetailData = {
  session: SessionItem
  roster: {
    student: {
      id: number
      name: string
      username: string
      email?: string
      student_profile?: { nis?: string; nisn?: string; gender?: string }
    }
    record: {
      id: number
      status: string
      method: string
      checked_in_at: string | null
      note: string | null
    } | null
  }[]
  summary: Record<string, number>
}

type Data<T> = { data: T }

export default function AdminAttendanceAnalytics() {
  const { tenant } = useTenant()
  const schoolName = tenant?.name || 'SMK PRATAMA KREATIF MANDIRI'

  const [data, setData] = useState<Payload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [period, setPeriod] = useState<'all' | 'month' | 'week' | 'today'>('all')

  // Filter Rombel / Kelas (Specific Class vs General)
  const [selectedClassId, setSelectedClassId] = useState<string>('all')

  // Main Tab Navigation: 'classes' | 'sessions' | 'at_risk'
  const [activeTab, setActiveTab] = useState<'classes' | 'sessions' | 'at_risk'>('classes')

  // Search & Filters for Session list
  const [sessionSearch, setSessionSearch] = useState('')
  const [sessionStatusFilter, setSessionStatusFilter] = useState<'all' | 'open' | 'closed'>('all')

  // Session Detail Modal
  const [activeSessionId, setActiveSessionId] = useState<number | null>(null)
  const [sessionDetail, setSessionDetail] = useState<SessionDetailData | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [rosterSearch, setRosterSearch] = useState('')

  function loadData(selectedPeriod = period, classId = selectedClassId) {
    setLoading(true)
    setError('')
    const query = new URLSearchParams()
    query.set('period', selectedPeriod)
    if (classId !== 'all') {
      query.set('class_group_id', classId)
    }

    apiRequest<Data<Payload>>(`/admin/academic/attendance-analytics?${query.toString()}`)
      .then((res) => setData(res.data))
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Gagal memuat analitik kehadiran.'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadData(period, selectedClassId)
  }, [period, selectedClassId])

  function openSessionModal(sessionId: number) {
    setActiveSessionId(sessionId)
    setSessionDetail(null)
    setLoadingDetail(true)
    setRosterSearch('')
    apiRequest<Data<SessionDetailData>>(`/admin/academic/attendance-sessions/${sessionId}`)
      .then((res) => setSessionDetail(res.data))
      .catch((cause) => alert(cause instanceof Error ? cause.message : 'Gagal memuat rincian sesi.'))
      .finally(() => setLoadingDetail(false))
  }

  function closeSessionModal() {
    setActiveSessionId(null)
    setSessionDetail(null)
  }

  // Get selected class name for display
  const selectedClassObj = useMemo(() => {
    if (!data?.all_classes || selectedClassId === 'all') return null
    return data.all_classes.find((c) => String(c.id) === String(selectedClassId)) || null
  }, [data?.all_classes, selectedClassId])

  // Filtered Sessions
  const filteredSessions = useMemo(() => {
    if (!data?.latest_sessions) return []
    return data.latest_sessions.filter((item) => {
      const matchSearch =
        item.title.toLowerCase().includes(sessionSearch.toLowerCase()) ||
        item.classroom?.title.toLowerCase().includes(sessionSearch.toLowerCase()) ||
        item.classroom?.teaching_assignment?.class_group?.name.toLowerCase().includes(sessionSearch.toLowerCase()) ||
        item.classroom?.teaching_assignment?.subject?.name.toLowerCase().includes(sessionSearch.toLowerCase())
      const matchStatus = sessionStatusFilter === 'all' || item.status.toLowerCase() === sessionStatusFilter
      return matchSearch && matchStatus
    })
  }, [data?.latest_sessions, sessionSearch, sessionStatusFilter])

  // Filtered Roster inside modal
  const filteredRoster = useMemo(() => {
    if (!sessionDetail?.roster) return []
    return sessionDetail.roster.filter((r) => {
      return (
        r.student.name.toLowerCase().includes(rosterSearch.toLowerCase()) ||
        (r.student.student_profile?.nis && r.student.student_profile.nis.includes(rosterSearch)) ||
        (r.record?.status && r.record.status.toLowerCase().includes(rosterSearch.toLowerCase()))
      )
    })
  }, [sessionDetail?.roster, rosterSearch])

  // CSV Export Function
  function exportAttendanceCsv() {
    if (!data) return
    const scopeLabel = selectedClassObj ? `Kelas ${selectedClassObj.name}` : 'Seluruh Rombel Sekolah'
    const rows = [
      ['REKAPITULASI PRESENSI - APPLEEDU'],
      ['Nama Sekolah', schoolName],
      ['Cakupan Laporan', scopeLabel],
      ['Tanggal Ekspor', new Date().toLocaleDateString('id-ID')],
      ['Periode', period === 'all' ? 'Sepanjang Waktu' : period === 'month' ? 'Bulan Berjalan' : period === 'week' ? 'Minggu Ini' : 'Hari Ini'],
      [''],
      ['No', 'Nama Rombel', 'Tingkat', 'Total Siswa', 'Total Sesi/Record', 'Hadir', 'Terlambat', 'Sakit', 'Izin', 'Alpa', 'Tingkat Kehadiran (%)', 'Status'],
    ]

    data.classes.forEach((cls, idx) => {
      rows.push([
        String(idx + 1),
        cls.name,
        String(cls.grade_level),
        String(cls.total_students),
        String(cls.records),
        String(cls.present),
        String(cls.late),
        String(cls.sick),
        String(cls.permission),
        String(cls.absent),
        `${cls.presence_rate}%`,
        cls.presence_rate >= 85 ? 'Prima' : cls.presence_rate >= 70 ? 'Standar' : 'Perhatian',
      ])
    })

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + rows.map((e) => e.map((val) => `"${val}"`).join(',')).join('\n')
    const encodedUri = encodeURI(csvContent)
    const link = document.createElement('a')
    link.setAttribute('href', encodedUri)
    const fileSlug = selectedClassObj ? `kelas-${selectedClassObj.name.toLowerCase().replace(/[\s-]+/g, '_')}` : 'semua_kelas'
    link.setAttribute('download', `rekap-presensi-${fileSlug}-${period}-${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  if (loading && !data) {
    return (
      <AppShell title="Kehadiran">
        <div className="space-y-4">
          <div className="h-8 w-60 animate-pulse rounded-xl bg-slate-200" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl bg-slate-100" />
            ))}
          </div>
          <div className="h-80 animate-pulse rounded-2xl bg-slate-100" />
        </div>
      </AppShell>
    )
  }

  if (!data) {
    return (
      <AppShell title="Kehadiran">
        <Card className="p-8 text-center">
          <h3 className="text-base font-semibold text-slate-800">Gagal Memuat Data Presensi</h3>
          <p className="mt-1 text-xs text-slate-500">{error || 'Tidak dapat terhubung ke server analitik.'}</p>
          <Button variant="primary" className="mt-4" onClick={() => loadData()}>
            Coba Lagi
          </Button>
        </Card>
      </AppShell>
    )
  }

  const activeMetrics = data.selected || data.overall
  const rate = activeMetrics.presence_rate ?? (activeMetrics.records ? Math.round(((activeMetrics.present + activeMetrics.late) / activeMetrics.records) * 100) : 0)

  const periodLabel =
    period === 'all'
      ? 'Sepanjang Waktu (Semester Berjalan)'
      : period === 'month'
        ? 'Bulan Berjalan'
        : period === 'week'
          ? 'Minggu Ini'
          : 'Hari Ini'

  const currentDateFormatted = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })

  // Total sums for classes in print view
  const totalStudentsInClasses = data.classes.reduce((acc, c) => acc + c.total_students, 0)
  const totalRecordsInClasses = data.classes.reduce((acc, c) => acc + c.records, 0)
  const totalPresentInClasses = data.classes.reduce((acc, c) => acc + c.present, 0)
  const totalLateInClasses = data.classes.reduce((acc, c) => acc + c.late, 0)
  const totalSickInClasses = data.classes.reduce((acc, c) => acc + c.sick, 0)
  const totalPermInClasses = data.classes.reduce((acc, c) => acc + c.permission, 0)
  const totalAbsentInClasses = data.classes.reduce((acc, c) => acc + c.absent, 0)

  return (
    <AppShell title="Kehadiran">
      {/* =========================================================================
          1. INTERACTIVE SCREEN UI (Hidden when printing via .no-print)
      ========================================================================== */}
      <div className="no-print">
        {/* Header Section with Class Filter & Actions */}
        <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-center">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center rounded-full bg-blue-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-blue-700">
                Presensi Sekolah
              </span>
              {selectedClassObj && (
                <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-slate-800 border border-slate-200">
                  Kelas: {selectedClassObj.name}
                </span>
              )}
            </div>
            <h1 className="mt-1 text-xl font-bold tracking-tight text-slate-900">
              Analitik Presensi {selectedClassObj ? `Kelas ${selectedClassObj.name}` : 'Sekolah'}
            </h1>
            <p className="mt-0.5 text-xs text-slate-500">
              {selectedClassObj
                ? `Statistik kehadiran khusus rombel ${selectedClassObj.name} (Tingkat ${selectedClassObj.grade_level}).`
                : 'Monitoring tingkat kehadiran sekolah dan pemantauan per rombel secara efisien.'}
            </p>
          </div>

          {/* Action & Filter Controls */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Filter Rombel Dropdown */}
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs shadow-2xs">
              <span className="text-[11px] font-semibold text-slate-500 hidden sm:inline">Rombel:</span>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="bg-transparent font-semibold text-slate-900 focus:outline-none cursor-pointer pr-1"
                aria-label="Pilih Rombel / Kelas"
              >
                <option value="all">Semua Rombel (Seluruh Sekolah)</option>
                {data.all_classes?.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} (Tingkat {c.grade_level})
                  </option>
                ))}
              </select>
              {selectedClassId !== 'all' && (
                <button
                  onClick={() => setSelectedClassId('all')}
                  className="ml-1 text-slate-400 hover:text-slate-700"
                  title="Reset ke semua kelas"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Period Selector Tabs */}
            <div className="flex rounded-xl bg-slate-100 p-0.5 text-[11px] font-semibold text-slate-600">
              <button
                onClick={() => setPeriod('all')}
                className={`rounded-lg px-2.5 py-1 transition ${period === 'all' ? 'bg-white text-blue-600 shadow-sm' : 'hover:text-slate-900'}`}
              >
                Semua
              </button>
              <button
                onClick={() => setPeriod('month')}
                className={`rounded-lg px-2.5 py-1 transition ${period === 'month' ? 'bg-white text-blue-600 shadow-sm' : 'hover:text-slate-900'}`}
              >
                Bulan Ini
              </button>
              <button
                onClick={() => setPeriod('week')}
                className={`rounded-lg px-2.5 py-1 transition ${period === 'week' ? 'bg-white text-blue-600 shadow-sm' : 'hover:text-slate-900'}`}
              >
                Minggu Ini
              </button>
              <button
                onClick={() => setPeriod('today')}
                className={`rounded-lg px-2.5 py-1 transition ${period === 'today' ? 'bg-white text-blue-600 shadow-sm' : 'hover:text-slate-900'}`}
              >
                Hari Ini
              </button>
            </div>

            <Button variant="secondary" size="sm" onClick={exportAttendanceCsv} className="h-8 text-xs px-3" title="Unduh CSV">
              <Download size={13} />
              <span className="hidden md:inline">Ekspor CSV</span>
            </Button>
            <Button variant="primary" size="sm" onClick={() => window.print()} className="h-8 text-xs px-3 shadow-xs" title="Cetak Dokumen Resmi PDF">
              <Printer size={13} />
              <span>Cetak Dokumen</span>
            </Button>
          </div>
        </div>

        {/* Selected Class Banner */}
        {selectedClassObj && (
          <div className="mt-3 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/80 px-3.5 py-2 text-xs text-slate-800">
            <span>
              Menampilkan data kelas: <b>{selectedClassObj.name}</b> (Tingkat {selectedClassObj.grade_level}).
            </span>
            <button
              onClick={() => setSelectedClassId('all')}
              className="font-semibold text-blue-600 hover:text-blue-800 underline text-[11px]"
            >
              Tampilkan Semua Kelas
            </button>
          </div>
        )}

        {error && <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">{error}</div>}

        {/* Primary KPI Metrics: Clean, Minimal, Professional Typography */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
          {/* Card 1: Rate Kehadiran */}
          <Card className="border-slate-200 bg-white p-3.5 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {selectedClassObj ? 'Hadir Kelas' : 'Tingkat Hadir'}
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                  rate >= 85 ? 'bg-emerald-50 text-emerald-700' : rate >= 70 ? 'bg-blue-50 text-blue-700' : 'bg-rose-50 text-rose-700'
                }`}
              >
                {rate >= 85 ? 'Prima' : rate >= 70 ? 'Standar' : 'Perhatian'}
              </span>
            </div>
            <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{rate}%</div>
            <div className="mt-2.5 h-1 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  rate >= 85 ? 'bg-emerald-600' : rate >= 70 ? 'bg-blue-600' : 'bg-rose-600'
                }`}
                style={{ width: `${Math.min(rate, 100)}%` }}
              />
            </div>
            <p className="mt-2 text-[10px] text-slate-400">{activeMetrics.records} total catatan</p>
          </Card>

          {/* Card 2: Total Sesi */}
          <Card className="border-slate-200 bg-white p-3.5 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Total Sesi</span>
            <div className="mt-2 text-2xl font-bold tracking-tight text-slate-900">{data.sessions_total}</div>
            <p className="mt-2 text-[10px] text-slate-400">{selectedClassObj ? 'Sesi kelas ini' : 'Sesi terselenggara'}</p>
          </Card>

          {/* Card 3: Hadir Tepat Waktu */}
          <Card className="border-slate-200 bg-white p-3.5 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Tepat Waktu</span>
            <div className="mt-2 text-2xl font-bold tracking-tight text-emerald-700">{activeMetrics.present}</div>
            <p className="mt-2 text-[10px] text-slate-400">Presensi reguler</p>
          </Card>

          {/* Card 4: Terlambat */}
          <Card className="border-slate-200 bg-white p-3.5 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Terlambat</span>
            <div className="mt-2 text-2xl font-bold tracking-tight text-amber-600">{activeMetrics.late}</div>
            <p className="mt-2 text-[10px] text-slate-400">Lewat batas toleransi</p>
          </Card>

          {/* Card 5: Alpa / Bolos */}
          <Card className="border-slate-200 bg-white p-3.5 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Alpa</span>
            <div className="mt-2 text-2xl font-bold tracking-tight text-rose-600">{activeMetrics.absent}</div>
            <p className="mt-2 text-[10px] text-slate-400">Tanpa keterangan</p>
          </Card>

          {/* Card 6: Izin & Sakit */}
          <Card className="border-slate-200 bg-white p-3.5 shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Izin / Sakit</span>
            <div className="mt-2 text-2xl font-bold tracking-tight text-slate-700">
              {activeMetrics.sick + activeMetrics.permission}
            </div>
            <p className="mt-2 text-[10px] text-slate-400">S: {activeMetrics.sick} • I: {activeMetrics.permission}</p>
          </Card>
        </div>

        {/* Tabbed Content Container (Eliminates excessive scrolling) */}
        <Card className="mt-5 overflow-hidden border-slate-200 p-0 shadow-xs">
          {/* Navigation Tabs Bar */}
          <div className="flex flex-wrap items-center justify-between border-b border-slate-200 bg-white px-5 pt-3">
            <div className="flex gap-4 sm:gap-6">
              <button
                onClick={() => setActiveTab('classes')}
                className={`border-b-2 pb-3 text-xs font-bold transition flex items-center gap-1.5 ${
                  activeTab === 'classes'
                    ? 'border-slate-900 text-slate-900'
                    : 'border-transparent text-slate-400 hover:text-slate-700'
                }`}
              >
                <span>{selectedClassObj ? `Detail Kelas (${selectedClassObj.name})` : 'Rekapitulasi Rombel'}</span>
                <span className="rounded-full bg-slate-100 px-1.5 py-0.2 text-[10px] font-semibold text-slate-600">
                  {data.classes.length}
                </span>
              </button>

              <button
                onClick={() => setActiveTab('sessions')}
                className={`border-b-2 pb-3 text-xs font-bold transition flex items-center gap-1.5 ${
                  activeTab === 'sessions'
                    ? 'border-slate-900 text-slate-900'
                    : 'border-transparent text-slate-400 hover:text-slate-700'
                }`}
              >
                <span>Log Sesi Presensi</span>
                <span className="rounded-full bg-slate-100 px-1.5 py-0.2 text-[10px] font-semibold text-slate-600">
                  {filteredSessions.length}
                </span>
              </button>

              <button
                onClick={() => setActiveTab('at_risk')}
                className={`border-b-2 pb-3 text-xs font-bold transition flex items-center gap-1.5 ${
                  activeTab === 'at_risk'
                    ? 'border-slate-900 text-slate-900'
                    : 'border-transparent text-slate-400 hover:text-slate-700'
                }`}
              >
                <span>Siswa Perlu Perhatian</span>
                {data.at_risk_students.length > 0 && (
                  <span className="rounded-full bg-slate-100 px-1.5 py-0.2 text-[10px] font-semibold text-slate-600">
                    {data.at_risk_students.length}
                  </span>
                )}
              </button>
            </div>

            {/* Quick search if on sessions tab */}
            {activeTab === 'sessions' && (
              <div className="flex items-center gap-2 pb-2">
                <div className="relative">
                  <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
                  <input
                    type="text"
                    placeholder="Cari sesi/mapel..."
                    value={sessionSearch}
                    onChange={(e) => setSessionSearch(e.target.value)}
                    className="h-7 w-44 rounded-lg border border-slate-200 bg-slate-50 pl-7 pr-2.5 text-xs placeholder:text-slate-400 focus:bg-white focus:border-slate-400 focus:outline-none"
                  />
                </div>

                <select
                  value={sessionStatusFilter}
                  onChange={(e) => setSessionStatusFilter(e.target.value as any)}
                  className="h-7 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] font-medium text-slate-700 focus:bg-white focus:border-slate-400 focus:outline-none"
                >
                  <option value="all">Semua Status</option>
                  <option value="open">Aktif (OPEN)</option>
                  <option value="closed">Selesai (CLOSED)</option>
                </select>
              </div>
            )}
          </div>

          {/* Tab 1: Rekapitulasi Rombel */}
          {activeTab === 'classes' && (
            <div className="p-4">
              <div className="max-h-[460px] overflow-y-auto pr-1 divide-y divide-slate-100 rounded-xl border border-slate-100 bg-white">
                {data.classes.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">Tidak ada catatan presensi untuk filter ini.</div>
                ) : (
                  data.classes.map((cls) => {
                    const classRate = cls.presence_rate
                    const totalRecorded = cls.records

                    return (
                      <div
                        key={cls.id}
                        className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/70 transition"
                      >
                        <div className="min-w-[170px]">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-xs sm:text-sm">{cls.name}</span>
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[9px] font-semibold text-slate-500">
                              Tingkat {cls.grade_level}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 mt-0.5">{cls.total_students} Siswa • {totalRecorded} Presensi</p>
                        </div>

                        {/* Visual Segmented Bar */}
                        <div className="flex-1 max-w-sm">
                          <div className="flex items-center justify-between text-[11px] mb-1">
                            <span className="text-slate-500 text-[10px]">Tingkat Kehadiran</span>
                            <span
                              className={`font-bold text-xs ${
                                classRate >= 85 ? 'text-emerald-700' : classRate >= 70 ? 'text-slate-800' : 'text-rose-700'
                              }`}
                            >
                              {classRate}%
                            </span>
                          </div>

                          <div className="flex h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                            {totalRecorded > 0 ? (
                              <>
                                <div
                                  style={{ width: `${(cls.present / totalRecorded) * 100}%` }}
                                  className="bg-emerald-600"
                                  title={`Hadir: ${cls.present}`}
                                />
                                <div
                                  style={{ width: `${(cls.late / totalRecorded) * 100}%` }}
                                  className="bg-amber-400"
                                  title={`Terlambat: ${cls.late}`}
                                />
                                <div
                                  style={{ width: `${((cls.sick + cls.permission) / totalRecorded) * 100}%` }}
                                  className="bg-sky-400"
                                  title={`Izin/Sakit: ${cls.sick + cls.permission}`}
                                />
                                <div
                                  style={{ width: `${(cls.absent / totalRecorded) * 100}%` }}
                                  className="bg-rose-500"
                                  title={`Alpa: ${cls.absent}`}
                                />
                              </>
                            ) : (
                              <div className="w-full bg-slate-200" title="Belum ada catatan" />
                            )}
                          </div>

                          <div className="mt-1 flex items-center gap-2 text-[10px] text-slate-400">
                            <span>Hadir: {cls.present}</span>
                            <span>•</span>
                            <span>Telat: {cls.late}</span>
                            <span>•</span>
                            <span>Izin/Sakit: {cls.sick + cls.permission}</span>
                            <span>•</span>
                            <span>Alpa: {cls.absent}</span>
                          </div>
                        </div>

                        {/* Status Badge */}
                        <div className="flex items-center gap-2">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                              classRate >= 85
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : classRate >= 70
                                  ? 'bg-slate-100 text-slate-800 border border-slate-200'
                                  : 'bg-rose-50 text-rose-800 border border-rose-200'
                            }`}
                          >
                            {classRate >= 85 ? 'Prima' : classRate >= 70 ? 'Standar' : 'Perhatian'}
                          </span>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>

              {/* Compact Distribution Summary */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 px-3.5 py-2 text-[11px] text-slate-600">
                <span className="font-semibold text-slate-700">Proporsi Status:</span>
                <div className="flex flex-wrap items-center gap-3">
                  <span>Hadir: <b>{activeMetrics.present}</b></span>
                  <span>•</span>
                  <span>Terlambat: <b>{activeMetrics.late}</b></span>
                  <span>•</span>
                  <span>Sakit: <b>{activeMetrics.sick}</b></span>
                  <span>•</span>
                  <span>Izin: <b>{activeMetrics.permission}</b></span>
                  <span>•</span>
                  <span>Alpa: <b>{activeMetrics.absent}</b></span>
                </div>
              </div>
            </div>
          )}

          {/* Tab 2: Log Sesi Presensi */}
          {activeTab === 'sessions' && (
            <div className="p-4">
              <div className="max-h-[460px] overflow-y-auto pr-1 divide-y divide-slate-100 rounded-xl border border-slate-100 bg-white">
                {filteredSessions.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    Tidak ada sesi presensi untuk filter ini.
                  </div>
                ) : (
                  filteredSessions.map((session) => {
                    const isOpen = session.status.toLowerCase() === 'open'
                    const className =
                      session.classroom?.teaching_assignment?.class_group?.name || session.classroom?.title || 'Kelas Umum'
                    const subjectName = session.classroom?.teaching_assignment?.subject?.name || 'Mata Pelajaran'
                    const dateStr = new Date(session.opens_at).toLocaleString('id-ID', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                    })

                    return (
                      <div
                        key={session.id}
                        onClick={() => openSessionModal(session.id)}
                        className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50 cursor-pointer transition"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <b className="text-xs sm:text-sm text-slate-900">{session.title}</b>
                            <span
                              className={`inline-flex items-center rounded px-1.5 py-0.2 text-[9px] font-bold ${
                                isOpen ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {session.status.toUpperCase()}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-500">
                            <span className="font-semibold text-slate-700">{className}</span> • {subjectName}
                            {session.creator?.name && ` • ${session.creator.name}`}
                          </p>
                          <p className="text-[10px] text-slate-400 mt-0.5">{dateStr}</p>
                        </div>

                        <div className="flex items-center justify-between sm:justify-end gap-3">
                          <div className="text-left sm:text-right">
                            <span className="text-xs font-semibold text-slate-800">{session.records_count} Siswa Terdata</span>
                          </div>

                          <Button
                            variant="secondary"
                            size="sm"
                            className="h-7 text-xs px-2.5"
                            onClick={(e) => {
                              e.stopPropagation()
                              openSessionModal(session.id)
                            }}
                          >
                            <Eye size={12} /> Roster
                          </Button>
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>
          )}

          {/* Tab 3: Siswa Perlu Perhatian */}
          {activeTab === 'at_risk' && (
            <div className="p-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 mb-3 text-xs text-slate-700 flex items-center justify-between">
                <span className="font-semibold">
                  Deteksi Dini Siswa dengan Akumulasi Alpa dan Keterlambatan Tertinggi
                </span>
                <span className="text-[10px] text-slate-500">
                  {selectedClassObj ? `Kelas ${selectedClassObj.name}` : 'Seluruh Sekolah'}
                </span>
              </div>

              <div className="max-h-[440px] overflow-y-auto pr-1 divide-y divide-slate-100 rounded-xl border border-slate-100 bg-white">
                {data.at_risk_students.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">
                    Semua siswa memiliki catatan kehadiran baik.
                  </div>
                ) : (
                  data.at_risk_students.map((st, idx) => (
                    <div key={st.id} className="flex items-center justify-between p-3 hover:bg-slate-50 transition">
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-bold text-slate-300 w-5 text-center">{idx + 1}</span>
                        <div>
                          <p className="text-xs font-bold text-slate-900">{st.name}</p>
                          <p className="text-[11px] text-slate-400">{st.class_name}</p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {st.absent_count > 0 && (
                          <span className="rounded bg-rose-50 border border-rose-200 px-2 py-0.5 text-xs font-bold text-rose-700">
                            {st.absent_count}x Alpa
                          </span>
                        )}
                        {st.late_count > 0 && (
                          <span className="rounded bg-amber-50 border border-amber-200 px-2 py-0.5 text-xs font-bold text-amber-700">
                            {st.late_count}x Telat
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </Card>

        {/* Modal: Roster & Detail Sesi Presensi */}
        {activeSessionId !== null && (
          <div
            className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-slate-950/40 p-4 backdrop-blur-xs"
            onClick={closeSessionModal}
          >
            <Card
              role="dialog"
              aria-modal="true"
              className="my-auto w-full max-w-2xl overflow-hidden p-0 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div className="flex items-start justify-between border-b border-slate-200 bg-slate-50/70 p-4">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Roster Presensi Siswa
                  </span>
                  <h3 className="mt-0.5 text-base font-bold text-slate-900">
                    {sessionDetail?.session.title || 'Memuat Sesi...'}
                  </h3>
                  {sessionDetail && (
                    <p className="mt-0.5 text-xs text-slate-500">
                      {sessionDetail.session.classroom?.teaching_assignment?.class_group?.name || 'Kelas'} •{' '}
                      {sessionDetail.session.classroom?.teaching_assignment?.subject?.name || 'Mata Pelajaran'} •{' '}
                      {new Date(sessionDetail.session.opens_at).toLocaleString('id-ID')}
                    </p>
                  )}
                </div>

                <Button variant="ghost" size="icon" aria-label="Tutup" onClick={closeSessionModal}>
                  <X size={16} />
                </Button>
              </div>

              {/* Modal Body */}
              <div className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
                {loadingDetail ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    <LoaderCircle size={24} className="mx-auto mb-2 animate-spin text-slate-600" />
                    Memuat data presensi siswa...
                  </div>
                ) : sessionDetail ? (
                  <>
                    {/* Quick Summary Pill inside Modal */}
                    <div className="grid grid-cols-5 gap-1.5 text-center text-xs">
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-1.5">
                        <span className="text-[10px] text-slate-500">Hadir</span>
                        <p className="text-sm font-bold text-emerald-700">{sessionDetail.summary.present || 0}</p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-1.5">
                        <span className="text-[10px] text-slate-500">Terlambat</span>
                        <p className="text-sm font-bold text-amber-700">{sessionDetail.summary.late || 0}</p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-1.5">
                        <span className="text-[10px] text-slate-500">Sakit/Izin</span>
                        <p className="text-sm font-bold text-slate-800">
                          {(sessionDetail.summary.sick || 0) + (sessionDetail.summary.permission || 0)}
                        </p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-1.5">
                        <span className="text-[10px] text-slate-500">Alpa</span>
                        <p className="text-sm font-bold text-rose-700">{sessionDetail.summary.absent || 0}</p>
                      </div>
                      <div className="rounded-lg border border-slate-200 bg-slate-50 p-1.5">
                        <span className="text-[10px] text-slate-500">Total</span>
                        <p className="text-sm font-bold text-slate-900">{sessionDetail.roster.length}</p>
                      </div>
                    </div>

                    {/* Search within Roster */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="relative flex-1">
                        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" size={13} />
                        <input
                          type="text"
                          placeholder="Cari nama atau NIS siswa..."
                          value={rosterSearch}
                          onChange={(e) => setRosterSearch(e.target.value)}
                          className="h-8 w-full rounded-lg border border-slate-200 bg-white pl-7 pr-2.5 text-xs placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
                        />
                      </div>
                      <span className="text-[11px] text-slate-400 shrink-0">
                        {filteredRoster.length} siswa
                      </span>
                    </div>

                    {/* Roster Table */}
                    <div className="rounded-lg border border-slate-200 overflow-hidden">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-700 font-semibold border-b border-slate-200">
                          <tr>
                            <th className="px-2.5 py-2 w-10 text-center">No</th>
                            <th className="px-2.5 py-2">Nama Siswa</th>
                            <th className="px-2.5 py-2">NIS</th>
                            <th className="px-2.5 py-2">Check-In</th>
                            <th className="px-2.5 py-2 text-center">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {filteredRoster.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="py-5 text-center text-slate-400 text-xs">
                                Tidak ada data siswa yang cocok.
                              </td>
                            </tr>
                          ) : (
                            filteredRoster.map((item, idx) => {
                              const status = item.record?.status || 'absent'
                              const checkedAt = item.record?.checked_in_at
                                ? new Date(item.record.checked_in_at).toLocaleTimeString('id-ID', {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })
                                : '-'

                              return (
                                <tr key={item.student.id} className="hover:bg-slate-50/50">
                                  <td className="px-2.5 py-2 text-center text-slate-400">{idx + 1}</td>
                                  <td className="px-2.5 py-2 font-semibold text-slate-900">
                                    {item.student.name}
                                    {item.record?.note && (
                                      <p className="text-[10px] text-slate-400 font-normal italic">
                                        {item.record.note}
                                      </p>
                                    )}
                                  </td>
                                  <td className="px-2.5 py-2 text-slate-600">
                                    {item.student.student_profile?.nis || '-'}
                                  </td>
                                  <td className="px-2.5 py-2 text-slate-600">{checkedAt}</td>
                                  <td className="px-2.5 py-2 text-center">
                                    <span
                                      className={`inline-block rounded px-2 py-0.5 text-[9px] font-bold capitalize ${
                                        status === 'present'
                                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                          : status === 'late'
                                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                            : status === 'sick' || status === 'permission'
                                              ? 'bg-sky-50 text-sky-800 border border-sky-200'
                                              : status === 'dispensation'
                                                ? 'bg-purple-50 text-purple-800 border border-purple-200'
                                                : 'bg-rose-50 text-rose-800 border border-rose-200'
                                      }`}
                                    >
                                      {status === 'present'
                                        ? 'Hadir'
                                        : status === 'late'
                                          ? 'Terlambat'
                                          : status === 'sick'
                                            ? 'Sakit'
                                            : status === 'permission'
                                              ? 'Izin'
                                              : status === 'dispensation'
                                                ? 'Dispensasi'
                                                : 'Alpa'}
                                    </span>
                                  </td>
                                </tr>
                              )
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  </>
                ) : (
                  <div className="py-6 text-center text-xs text-slate-400">Data sesi tidak ditemukan.</div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="flex justify-between items-center border-t border-slate-200 bg-slate-50/50 p-3">
                <span className="text-[10px] text-slate-400 font-mono">
                  appleEdu Academic
                </span>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" className="h-7 text-xs px-2.5" onClick={() => window.print()}>
                    <Printer size={12} /> Cetak Sesi
                  </Button>
                  <Button variant="dark" size="sm" className="h-7 text-xs px-2.5" onClick={closeSessionModal}>
                    Tutup
                  </Button>
                </div>
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* =========================================================================
          2. DEDICATED OFFICIAL SCHOOL REPORT PRINT LAYOUT (Visible only when printing)
      ========================================================================== */}
      <div className="only-print bg-white text-slate-900 font-sans p-1">
        {/* Kop Surat / Banner Header Resmi AppleEdu */}
        <div className="rounded-2xl bg-[#0D1B36] p-4 text-white shadow-xs flex items-center justify-between mb-3 border border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="rounded bg-blue-500/20 px-2 py-0.5 text-[9px] font-bold text-blue-200 border border-blue-400/30 uppercase tracking-wider">
                appleEdu Academic
              </span>
              <span className="text-[10px] text-slate-300">
                Tahun Ajaran 2025/2026
              </span>
            </div>
            <h1 className="text-lg font-black uppercase tracking-tight text-white mt-1 leading-tight">
              {schoolName}
            </h1>
            <p className="text-[11px] text-slate-300 mt-0.5">
              {selectedClassObj
                ? `Laporan Rekapitulasi Presensi Kelas: ${selectedClassObj.name} (Tingkat ${selectedClassObj.grade_level})`
                : 'Laporan Rekapitulasi Presensi & Evaluasi Kedisiplinan Siswa'}
            </p>
          </div>
          <div className="text-right">
            <div className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 backdrop-blur-xs">
              <span className="text-[9px] font-bold uppercase tracking-wider text-blue-200 block">Status Laporan</span>
              <span className="text-xs font-bold text-emerald-300">Resmi &amp; Terverifikasi</span>
            </div>
            <p className="text-[9px] text-slate-400 mt-1 font-mono">
              REF: EDU-ATT-{new Date().getFullYear()}{String(new Date().getMonth() + 1).padStart(2, '0')}-01
            </p>
          </div>
        </div>

        {/* Informasi Periode & Parameter Laporan */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 mb-3 flex items-center justify-between text-xs">
          <div>
            <span className="text-slate-500">Cakupan / Rombel: </span>
            <span className="font-bold text-slate-900">
              {selectedClassObj ? `Kelas ${selectedClassObj.name} (Tingkat ${selectedClassObj.grade_level})` : 'Seluruh Rombel Sekolah'}
            </span>
          </div>
          <div>
            <span className="text-slate-500">Periode Evaluasi: </span>
            <span className="font-bold text-slate-900">{periodLabel}</span>
          </div>
          <div>
            <span className="text-slate-500">Tanggal Dicetak: </span>
            <span className="font-bold text-slate-900">{currentDateFormatted}</span>
          </div>
          <div>
            <span className="text-slate-500">Total Catatan: </span>
            <span className="font-bold text-blue-900">{activeMetrics.records} Record</span>
          </div>
        </div>

        {/* Executive Summary Box Row (5 KPI Boxes) */}
        <div className="grid grid-cols-5 gap-2 mb-3 text-xs">
          <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-2.5 text-center">
            <span className="text-[10px] font-bold text-blue-700 uppercase tracking-wider block">
              {selectedClassObj ? 'Hadir Kelas' : 'Tingkat Hadir'}
            </span>
            <div className="text-xl font-black text-blue-900 mt-0.5">{rate}%</div>
            <span className="text-[9px] text-blue-700 font-semibold block mt-0.5">
              {rate >= 85 ? 'Sangat Baik' : 'Cukup / Standar'}
            </span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Tepat Waktu</span>
            <div className="text-xl font-bold text-emerald-700 mt-0.5">{activeMetrics.present}</div>
            <span className="text-[9px] text-slate-400 block mt-0.5">Presensi reguler</span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Terlambat</span>
            <div className="text-xl font-bold text-amber-600 mt-0.5">{activeMetrics.late}</div>
            <span className="text-[9px] text-slate-400 block mt-0.5">Lewat batas toleransi</span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Izin / Sakit</span>
            <div className="text-xl font-bold text-slate-700 mt-0.5">{activeMetrics.sick + activeMetrics.permission}</div>
            <span className="text-[9px] text-slate-400 block mt-0.5">S: {activeMetrics.sick} • I: {activeMetrics.permission}</span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-2.5 text-center">
            <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Alpa</span>
            <div className="text-xl font-bold text-rose-600 mt-0.5">{activeMetrics.absent}</div>
            <span className="text-[9px] text-slate-400 block mt-0.5">Tanpa keterangan</span>
          </div>
        </div>

        {/* Formal Table: Rekapitulasi Presensi per Rombel */}
        <div className="rounded-xl border border-slate-300 overflow-hidden mb-3">
          <div className="bg-slate-100 px-3 py-1.5 border-b border-slate-300 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
              {selectedClassObj ? `Tabel Rekapitulasi Presensi Kelas: ${selectedClassObj.name}` : 'Tabel Rekapitulasi Presensi per Rombel / Kelas'}
            </span>
            <span className="text-[10px] text-slate-500">{data.classes.length} Rombel Terdata</span>
          </div>

          <table className="w-full text-left text-[11px] border-collapse">
            <thead className="bg-slate-50 text-slate-800 font-bold border-b border-slate-300">
              <tr>
                <th className="px-2 py-1.5 text-center border-r border-slate-200 w-8">No</th>
                <th className="px-2.5 py-1.5 border-r border-slate-200">Nama Rombel / Kelas</th>
                <th className="px-2 py-1.5 text-center border-r border-slate-200 w-16">Tingkat</th>
                <th className="px-2 py-1.5 text-center border-r border-slate-200 w-16">Jml Siswa</th>
                <th className="px-2 py-1.5 text-center border-r border-slate-200 w-20">Total Sesi</th>
                <th className="px-2 py-1.5 text-center border-r border-slate-200 w-14">Hadir</th>
                <th className="px-2 py-1.5 text-center border-r border-slate-200 w-14">Telat</th>
                <th className="px-2 py-1.5 text-center border-r border-slate-200 w-14">S/I</th>
                <th className="px-2 py-1.5 text-center border-r border-slate-200 w-14">Alpa</th>
                <th className="px-2.5 py-1.5 text-center border-r border-slate-200 w-20">% Hadir</th>
                <th className="px-2.5 py-1.5 text-center w-24">Evaluasi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {data.classes.map((cls, idx) => {
                const classRate = cls.presence_rate
                return (
                  <tr key={cls.id} className={idx % 2 === 1 ? 'bg-slate-50/50' : 'bg-white'}>
                    <td className="px-2 py-1.5 text-center border-r border-slate-200 text-slate-500">{idx + 1}</td>
                    <td className="px-2.5 py-1.5 font-bold text-slate-900 border-r border-slate-200">{cls.name}</td>
                    <td className="px-2 py-1.5 text-center border-r border-slate-200 text-slate-700">Tingkat {cls.grade_level}</td>
                    <td className="px-2 py-1.5 text-center border-r border-slate-200 text-slate-800">{cls.total_students}</td>
                    <td className="px-2 py-1.5 text-center border-r border-slate-200 text-slate-800">{cls.records}</td>
                    <td className="px-2 py-1.5 text-center border-r border-slate-200 font-semibold text-emerald-700">{cls.present}</td>
                    <td className="px-2 py-1.5 text-center border-r border-slate-200 font-semibold text-amber-700">{cls.late}</td>
                    <td className="px-2 py-1.5 text-center border-r border-slate-200 font-semibold text-slate-700">{cls.sick + cls.permission}</td>
                    <td className="px-2 py-1.5 text-center border-r border-slate-200 font-bold text-rose-700">{cls.absent}</td>
                    <td className="px-2.5 py-1.5 text-center border-r border-slate-200 font-bold">
                      <span className={classRate >= 85 ? 'text-emerald-700' : classRate >= 70 ? 'text-slate-800' : 'text-rose-700'}>
                        {classRate}%
                      </span>
                    </td>
                    <td className="px-2.5 py-1.5 text-center">
                      <span className={`inline-block px-1.5 py-0.2 rounded text-[9px] font-bold ${
                        classRate >= 85
                          ? 'bg-emerald-50 text-emerald-800'
                          : classRate >= 70
                            ? 'bg-slate-100 text-slate-800'
                            : 'bg-rose-50 text-rose-800'
                      }`}>
                        {classRate >= 85 ? 'Prima' : classRate >= 70 ? 'Standar' : 'Perhatian'}
                      </span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
            {/* Table Footer Summary */}
            <tfoot className="bg-slate-100 font-bold border-t-2 border-slate-300 text-slate-900">
              <tr>
                <td colSpan={3} className="px-3 py-1.5 text-right border-r border-slate-200 uppercase tracking-wider text-[10px]">
                  {selectedClassObj ? `Total Kelas ${selectedClassObj.name}:` : 'Total Sekolah:'}
                </td>
                <td className="px-2 py-1.5 text-center border-r border-slate-200">{totalStudentsInClasses}</td>
                <td className="px-2 py-1.5 text-center border-r border-slate-200">{totalRecordsInClasses}</td>
                <td className="px-2 py-1.5 text-center border-r border-slate-200 text-emerald-800">{totalPresentInClasses}</td>
                <td className="px-2 py-1.5 text-center border-r border-slate-200 text-amber-800">{totalLateInClasses}</td>
                <td className="px-2 py-1.5 text-center border-r border-slate-200 text-slate-800">{totalSickInClasses + totalPermInClasses}</td>
                <td className="px-2 py-1.5 text-center border-r border-slate-200 text-rose-800">{totalAbsentInClasses}</td>
                <td className="px-2.5 py-1.5 text-center border-r border-slate-200 text-blue-900 text-xs font-black">{rate}%</td>
                <td className="px-2.5 py-1.5 text-center text-xs font-bold text-slate-700">{rate >= 85 ? 'Sangat Baik' : 'Cukup'}</td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Section: Rekomendasi Siswa untuk Tindak Lanjut Guru BK / Wali Kelas */}
        {data.at_risk_students.length > 0 && (
          <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 mb-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-700 block mb-1">
              Catatan Khusus: Rekomendasi Siswa untuk Pembinaan Guru BK &amp; Wali Kelas {selectedClassObj ? `(${selectedClassObj.name})` : ''}
            </span>
            <div className="flex flex-wrap gap-2 text-[11px]">
              {data.at_risk_students.map((st, i) => (
                <div key={st.id} className="rounded border border-slate-200 bg-white px-2 py-0.5 flex items-center gap-2">
                  <span className="font-bold text-slate-900">{i + 1}. {st.name}</span>
                  <span className="text-slate-400">({st.class_name})</span>
                  {st.absent_count > 0 && (
                    <span className="text-[9px] font-bold bg-rose-50 text-rose-700 border border-rose-200 px-1 rounded">
                      {st.absent_count}x Alpa
                    </span>
                  )}
                  {st.late_count > 0 && (
                    <span className="text-[9px] font-bold bg-amber-50 text-amber-700 border border-amber-200 px-1 rounded">
                      {st.late_count}x Telat
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Lembar Tanda Tangan & Pengesahan Dokumen */}
        <div className="grid grid-cols-2 gap-8 pt-3 text-xs text-slate-900 page-break-inside-avoid">
          <div>
            <p className="text-slate-500">Mengetahui / Memeriksa,</p>
            <p className="font-bold text-slate-900 mt-0.5">Waka Kesiswaan &amp; Petugas Presensi</p>
            <div className="h-14" />
            <p className="font-bold text-slate-900 border-b border-slate-400 pb-0.5 inline-block min-w-44">
              ( .............................................................. )
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5 font-mono">NIP. .......................................................</p>
          </div>

          <div className="text-right">
            <p className="text-slate-500">Muara Sabak, {currentDateFormatted}</p>
            <p className="font-bold text-slate-900 mt-0.5">Kepala Sekolah {schoolName}</p>
            <div className="h-14" />
            <p className="font-bold text-slate-900 border-b border-slate-400 pb-0.5 inline-block min-w-44 text-right">
              Budi Santoso, S.Kom., M.T.
            </p>
            <p className="text-[10px] text-slate-500 mt-0.5 font-mono">NIP. 19820515 200801 1 008</p>
          </div>
        </div>

        {/* Footer Legalitas Dokumen */}
        <div className="border-t border-slate-200 mt-4 pt-2 flex items-center justify-between text-[9px] text-slate-400">
          <span>Dokumen resmi dicetak melalui platform appleEdu Academic. Sah dan terverifikasi tanpa tanda tangan basah jika dilengkapi kode validasi sistem.</span>
          <span className="font-mono">Hal: 1 / 1</span>
        </div>
      </div>

      {/* Embedded Print Stylesheet */}
      <style>{`
        @media screen {
          .only-print {
            display: none !important;
          }
        }
        @media print {
          @page {
            size: A4 portrait;
            margin: 8mm 10mm 8mm 10mm;
          }
          * {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
            color-adjust: exact !important;
          }
          html, body {
            background: #ffffff !important;
            margin: 0 !important;
            padding: 0 !important;
          }
          .no-print {
            display: none !important;
          }
          .only-print {
            display: block !important;
            width: 100% !important;
            page-break-after: avoid !important;
            page-break-inside: avoid !important;
            break-after: avoid !important;
            break-inside: avoid !important;
          }
        }
      `}</style>
    </AppShell>
  )
}
