import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  CalendarCheck2,
  Clock3,
  Eye,
  FileSpreadsheet,
  MessageCircle,
  RotateCcw,
  Search,
  ShieldAlert,
  UserCheck,
  UsersRound,
  X,
} from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import { Button, Card, Input } from '@/components/ui'
import { apiRequest } from '@/lib/api/client'

type Summary = {
  records: number
  present: number
  late: number
  sick: number
  permission: number
  absent: number
  dispensation: number
}

type SessionItem = {
  id: number
  title: string
  status: string
  opens_at: string
  closes_at?: string | null
  late_after?: string | null
  allow_manual: boolean
  require_dynamic_qr: boolean
  require_selfie: boolean
  records_count: number
  creator?: { id: number; name: string } | null
  classroom?: {
    id: number
    title: string
    subject?: { id: number; code: string; name: string } | null
    class_group?: { id: number; name: string } | null
    teaching_assignment?: {
      subject?: { id: number; code: string; name: string } | null
      class_group?: { id: number; name: string } | null
    } | null
  } | null
  breakdown: {
    present: number
    late: number
    sick: number
    permission: number
    absent: number
    dispensation: number
  }
}

type StudentRecap = {
  id: number
  name: string
  username: string
  email: string
  nis: string
  nisn: string
  phone?: string | null
  parent_name?: string | null
  parent_phone?: string | null
  class_group_id: number
  class_group_name: string
  total_sessions: number
  present: number
  late: number
  sick: number
  permission: number
  absent: number
  dispensation: number
  attendance_percentage: number
  is_at_risk: boolean
}

type FilterOptions = {
  class_groups: { id: number; name: string; grade_level: number }[]
  subjects: { id: number; code: string; name: string }[]
  academic_years: { id: number; name: string }[]
}

type Payload = {
  today: Summary
  month: Summary
  sessions_total: number
  latest_sessions: SessionItem[]
  student_recap: StudentRecap[]
  filter_options: FilterOptions
}

type SessionDetailRoster = {
  student: {
    id: number
    name: string
    username: string
    email: string
    phone?: string | null
    parent_name?: string | null
    parent_phone?: string | null
    nis: string
  }
  record?: {
    id: number
    status: string
    method: string
    checked_in_at?: string | null
    note?: string | null
    selfie_path?: string | null
    distance_meters?: number | null
    verified_by?: string | null
  } | null
}

type SessionDetailPayload = {
  session: SessionItem
  roster: SessionDetailRoster[]
  summary: {
    total: number
    present: number
    late: number
    sick: number
    permission: number
    absent: number
    dispensation: number
    unrecorded: number
  }
}

type StudentHistoryItem = {
  session_id: number
  session_title: string
  opens_at: string
  status: string
  method: string
  checked_in_at?: string | null
  note?: string | null
  subject_name: string
  subject_code: string
  teacher_name: string
  class_group_name: string
}

type StudentHistoryPayload = {
  student: {
    id: number
    name: string
    username: string
    email: string
    phone?: string | null
    nis: string
    nisn: string
    parent_name?: string | null
    parent_phone?: string | null
    class_group_name: string
  }
  summary: {
    total_sessions: number
    present: number
    late: number
    sick: number
    permission: number
    absent: number
    dispensation: number
    attendance_percentage: number
    is_at_risk: boolean
  }
  history: StudentHistoryItem[]
}

type Data<T> = { data: T; message?: string }

export default function AdminAttendanceAnalytics() {
  const [data, setData] = useState<Payload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // View Mode
  const [activeTab, setActiveTab] = useState<'sessions' | 'students'>('sessions')

  // Filters
  const [search, setSearch] = useState('')
  const [selectedClassId, setSelectedClassId] = useState<string>('all')
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('all')
  const [selectedStatus, setSelectedStatus] = useState<string>('all')
  const [selectedRisk, setSelectedRisk] = useState<string>('all')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [sessionLimit, setSessionLimit] = useState(5)

  // Modals
  const [selectedSessionId, setSelectedSessionId] = useState<number | null>(null)
  const [sessionDetail, setSessionDetail] = useState<SessionDetailPayload | null>(null)
  const [loadingSession, setLoadingSession] = useState(false)
  const [updatingRecordId, setUpdatingRecordId] = useState<number | null>(null)

  const [selectedStudentId, setSelectedStudentId] = useState<number | null>(null)
  const [studentHistory, setStudentHistory] = useState<StudentHistoryPayload | null>(null)
  const [loadingStudent, setLoadingStudent] = useState(false)

  // Export state
  const [exporting, setExporting] = useState(false)

  const loadRequestId = useRef(0)

  async function loadData() {
    const current = ++loadRequestId.current
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (selectedClassId !== 'all') params.append('class_group_id', selectedClassId)
      if (selectedSubjectId !== 'all') params.append('subject_id', selectedSubjectId)
      if (selectedStatus !== 'all') params.append('status', selectedStatus)
      if (fromDate) params.append('from_date', fromDate)
      if (toDate) params.append('to_date', toDate)
      if (search.trim()) params.append('search', search.trim())

      const url = `/admin/academic/attendance-analytics${params.toString() ? `?${params.toString()}` : ''}`
      const response = await apiRequest<Data<Payload>>(url)

      if (current === loadRequestId.current) {
        setData(response.data)
      }
    } catch (e) {
      if (current === loadRequestId.current) {
        setError(e instanceof Error ? e.message : 'Gagal memuat data analitik kehadiran.')
      }
    } finally {
      if (current === loadRequestId.current) {
        setLoading(false)
      }
    }
  }

  useEffect(() => {
    void loadData()
  }, [selectedClassId, selectedSubjectId, selectedStatus, fromDate, toDate])

  function resetFilters() {
    setSearch('')
    setSelectedClassId('all')
    setSelectedSubjectId('all')
    setSelectedStatus('all')
    setSelectedRisk('all')
    setFromDate('')
    setToDate('')
  }

  const hasActiveFilters = useMemo(() => {
    return (
      search.trim() !== '' ||
      selectedClassId !== 'all' ||
      selectedSubjectId !== 'all' ||
      selectedStatus !== 'all' ||
      selectedRisk !== 'all' ||
      fromDate !== '' ||
      toDate !== ''
    )
  }, [search, selectedClassId, selectedSubjectId, selectedStatus, selectedRisk, fromDate, toDate])

  // Filtered Sessions (client-side search refinement)
  const filteredSessions = useMemo(() => {
    if (!data?.latest_sessions) return []
    const q = search.trim().toLowerCase()
    if (!q) return data.latest_sessions

    return data.latest_sessions.filter(s => {
      const title = s.title.toLowerCase()
      const className = (s.classroom?.teaching_assignment?.class_group?.name ?? '').toLowerCase()
      const subjectName = (s.classroom?.teaching_assignment?.subject?.name ?? '').toLowerCase()
      const creatorName = (s.creator?.name ?? '').toLowerCase()
      return (
        title.includes(q) ||
        className.includes(q) ||
        subjectName.includes(q) ||
        creatorName.includes(q)
      )
    })
  }, [data?.latest_sessions, search])

  // Filtered Student Recap
  const filteredStudents = useMemo(() => {
    if (!data?.student_recap) return []
    let list = data.student_recap

    // Filter Risk
    if (selectedRisk === 'at_risk') {
      list = list.filter(stu => stu.is_at_risk)
    } else if (selectedRisk === 'low_presence') {
      list = list.filter(stu => stu.attendance_percentage < 75)
    }

    // Filter Search
    const q = search.trim().toLowerCase()
    if (q) {
      list = list.filter(stu => {
        const name = stu.name.toLowerCase()
        const nis = stu.nis.toLowerCase()
        const username = stu.username.toLowerCase()
        const className = stu.class_group_name.toLowerCase()
        return (
          name.includes(q) ||
          nis.includes(q) ||
          username.includes(q) ||
          className.includes(q)
        )
      })
    }

    return list
  }, [data?.student_recap, selectedRisk, search])

  // Count of students at risk
  const atRiskCount = useMemo(() => {
    return data?.student_recap?.filter(s => s.is_at_risk).length ?? 0
  }, [data?.student_recap])

  // Open Session Detail Modal
  async function openSessionDetail(sessionId: number) {
    setSelectedSessionId(sessionId)
    setSessionDetail(null)
    setLoadingSession(true)
    try {
      const res = await apiRequest<Data<SessionDetailPayload>>(
        `/admin/academic/attendance-sessions/${sessionId}`,
      )
      setSessionDetail(res.data)
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Gagal memuat detail sesi.')
      setSelectedSessionId(null)
    } finally {
      setLoadingSession(false)
    }
  }

  // Open Student History Modal
  async function openStudentHistory(studentId: number) {
    setSelectedStudentId(studentId)
    setStudentHistory(null)
    setLoadingStudent(true)
    try {
      const res = await apiRequest<Data<StudentHistoryPayload>>(
        `/admin/academic/attendance-students/${studentId}`,
      )
      setStudentHistory(res.data)
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Gagal memuat riwayat siswa.')
      setSelectedStudentId(null)
    } finally {
      setLoadingStudent(false)
    }
  }

  // Update Record from Session Detail
  async function handleUpdateRecord(studentId: number, status: string, note?: string) {
    if (!selectedSessionId) return
    setUpdatingRecordId(studentId)
    try {
      await apiRequest(
        `/admin/academic/attendance-sessions/${selectedSessionId}/records`,
        {
          method: 'PUT',
          body: JSON.stringify({ student_id: studentId, status, note }),
        },
      )
      // Reload session detail
      const res = await apiRequest<Data<SessionDetailPayload>>(
        `/admin/academic/attendance-sessions/${selectedSessionId}`,
      )
      setSessionDetail(res.data)
      // Also reload main list in background
      void loadData()
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Gagal memperbarui status presensi.')
    } finally {
      setUpdatingRecordId(null)
    }
  }

  // Export to Excel
  async function handleExportExcel() {
    if (!data) return
    setExporting(true)
    try {
      const { Workbook } = await import('exceljs')
      const wb = new Workbook()
      wb.creator = 'appleEdu'
      wb.created = new Date()

      // Sheet 1: Rekap Kehadiran Siswa
      const wsStudents = wb.addWorksheet('Rekap Kehadiran Siswa')
      wsStudents.columns = [
        { header: 'No', key: 'no', width: 6 },
        { header: 'NIS', key: 'nis', width: 14 },
        { header: 'Nama Siswa', key: 'name', width: 26 },
        { header: 'Kelas / Rombel', key: 'class', width: 18 },
        { header: 'Total Sesi', key: 'total', width: 12 },
        { header: 'Hadir (H)', key: 'present', width: 12 },
        { header: 'Terlambat (T)', key: 'late', width: 14 },
        { header: 'Sakit (S)', key: 'sick', width: 10 },
        { header: 'Izin (I)', key: 'permission', width: 10 },
        { header: 'Alpa (A)', key: 'absent', width: 10 },
        { header: '% Kehadiran', key: 'percentage', width: 14 },
        { header: 'Status Risiko', key: 'risk', width: 18 },
        { header: 'No. WA Ortu', key: 'parent_phone', width: 16 },
      ]

      // Header style
      wsStudents.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
      wsStudents.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF1E293B' },
      }
      wsStudents.views = [{ state: 'frozen', ySplit: 1 }]

      data.student_recap.forEach((stu, idx) => {
        const row = wsStudents.addRow({
          no: idx + 1,
          nis: stu.nis,
          name: stu.name,
          class: stu.class_group_name,
          total: stu.total_sessions,
          present: stu.present,
          late: stu.late,
          sick: stu.sick,
          permission: stu.permission,
          absent: stu.absent,
          percentage: `${stu.attendance_percentage}%`,
          risk: stu.is_at_risk ? 'PERLU PERHATIAN (ALPA >= 3)' : 'Aman',
          parent_phone: stu.parent_phone ?? '—',
        })

        if (stu.absent > 0) {
          row.getCell('absent').fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FFFEE2E2' },
          }
        }
        if (stu.is_at_risk) {
          row.getCell('risk').font = { bold: true, color: { argb: 'FFDC2626' } }
        }
      })

      // Sheet 2: Daftar Sesi Presensi
      const wsSessions = wb.addWorksheet('Daftar Sesi Presensi')
      wsSessions.columns = [
        { header: 'No', key: 'no', width: 6 },
        { header: 'Judul Sesi', key: 'title', width: 28 },
        { header: 'Kelas / Rombel', key: 'class', width: 18 },
        { header: 'Mata Pelajaran', key: 'subject', width: 22 },
        { header: 'Guru Pengampu', key: 'creator', width: 20 },
        { header: 'Waktu Pelaksanaan', key: 'opens_at', width: 20 },
        { header: 'Status Sesi', key: 'status', width: 14 },
        { header: 'Hadir', key: 'present', width: 10 },
        { header: 'Terlambat', key: 'late', width: 12 },
        { header: 'Sakit', key: 'sick', width: 10 },
        { header: 'Izin', key: 'permission', width: 10 },
        { header: 'Alpa', key: 'absent', width: 10 },
        { header: 'Total Terdata', key: 'total_records', width: 14 },
      ]

      wsSessions.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
      wsSessions.getRow(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF2563EB' },
      }
      wsSessions.views = [{ state: 'frozen', ySplit: 1 }]

      data.latest_sessions.forEach((s, idx) => {
        wsSessions.addRow({
          no: idx + 1,
          title: s.title,
          class: s.classroom?.teaching_assignment?.class_group?.name ?? '—',
          subject: s.classroom?.teaching_assignment?.subject?.name ?? '—',
          creator: s.creator?.name ?? '—',
          opens_at: formatDateTime(s.opens_at),
          status: s.status.toUpperCase(),
          present: s.breakdown.present,
          late: s.breakdown.late,
          sick: s.breakdown.sick,
          permission: s.breakdown.permission,
          absent: s.breakdown.absent,
          total_records: s.records_count,
        })
      })

      // Generate & Trigger Download
      const buffer = await wb.xlsx.writeBuffer()
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `Laporan_Kehadiran_Sekolah_${new Date().toISOString().slice(0, 10)}.xlsx`
      a.click()
      URL.revokeObjectURL(url)
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Gagal membuat file Excel.')
    } finally {
      setExporting(false)
    }
  }

  const today = data?.today
  const todayPresenceRate = today?.records
    ? Math.round(((today.present + today.late) / today.records) * 100)
    : 0

  return (
    <AppShell title="Kehadiran & Presensi">
      {/* Header Halaman */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.14em] text-blue-600">
            Presensi & Kehadiran Sekolah
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Monitoring & Rekapitulasi Kehadiran
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Pusat pemantauan sesi presensi kelas digital, rekap kehadiran siswa, dan supervisi ketidakhadiran.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={handleExportExcel}
            disabled={exporting || !data}
            className="gap-2 shadow-sm"
          >
            <FileSpreadsheet size={16} className="text-emerald-600" />
            {exporting ? 'Membuat Excel...' : 'Export Laporan (.xlsx)'}
          </Button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 shadow-sm"
        >
          {error}
        </div>
      )}

      {/* KPI Metric Cards */}
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          icon={<CalendarCheck2 className="text-blue-600" />}
          value={data?.sessions_total ?? '—'}
          label="Total Sesi Presensi"
          sublabel="Semua ruang kelas digital"
        />
        <MetricCard
          icon={<UserCheck className="text-emerald-600" />}
          value={`${todayPresenceRate}%`}
          label="Kehadiran Hari Ini"
          sublabel={`${(today?.present ?? 0) + (today?.late ?? 0)} hadir dari ${today?.records ?? 0} tercatat`}
          tone="emerald"
        />
        <MetricCard
          icon={<Clock3 className="text-amber-600" />}
          value={today?.late ?? 0}
          label="Terlambat Hari Ini"
          sublabel="Check-in melewati batas jam"
          tone="amber"
        />
        <MetricCard
          icon={<UsersRound className="text-sky-600" />}
          value={(today?.sick ?? 0) + (today?.permission ?? 0)}
          label="Sakit & Izin Hari Ini"
          sublabel={`${today?.sick ?? 0} sakit, ${today?.permission ?? 0} izin`}
          tone="sky"
        />
        <MetricCard
          icon={<ShieldAlert className={today?.absent ? 'text-rose-600' : 'text-slate-400'} />}
          value={today?.absent ?? 0}
          label="Alpa Hari Ini"
          sublabel={
            atRiskCount > 0
              ? `${atRiskCount} siswa berisiko (Alpa ≥ 3)`
              : 'Tanpa keterangan absen'
          }
          tone={today?.absent ? 'rose' : 'slate'}
          highlight={Boolean(today?.absent && today.absent > 0)}
        />
      </div>

      {/* Main Card with Tabs & Filters */}
      <Card className="mt-6 overflow-hidden p-0 shadow-sm">
        {/* Navigation Tab Header */}
        <div className="flex flex-col border-b border-slate-200 bg-slate-50/50 p-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-2 overflow-x-auto">
            <button
              onClick={() => setActiveTab('sessions')}
              className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                activeTab === 'sessions'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-200/60'
              }`}
            >
              <CalendarCheck2 size={15} />
              <span>Sesi Presensi Kelas</span>
              <span
                className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  activeTab === 'sessions'
                    ? 'bg-slate-800 text-slate-200'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {filteredSessions.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('students')}
              className={`flex items-center gap-2 whitespace-nowrap rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                activeTab === 'students'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-200/60'
              }`}
            >
              <UsersRound size={15} />
              <span>Rekapitulasi Kehadiran Siswa</span>
              <span
                className={`ml-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  activeTab === 'students'
                    ? 'bg-slate-800 text-slate-200'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {filteredStudents.length}
              </span>
              {atRiskCount > 0 && (
                <span className="flex items-center gap-0.5 rounded-full bg-rose-500 px-1.5 py-0.5 text-[9px] font-bold text-white">
                  <AlertTriangle size={10} />
                  {atRiskCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Toolbar Filter Panel */}
        <div className="border-b border-slate-100 bg-white p-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
            {/* Search Input */}
            <div className="relative xl:col-span-2">
              <Search
                size={15}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && void loadData()}
                className="h-9 pl-9 pr-8 text-xs"
                placeholder={
                  activeTab === 'sessions'
                    ? 'Cari judul sesi, rombel, mapel, atau nama guru...'
                    : 'Cari nama siswa, NIS, atau rombel...'
                }
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                  title="Hapus pencarian"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Filter Kelas */}
            <FilterSelect
              label="Rombel"
              value={selectedClassId}
              onChange={setSelectedClassId}
            >
              <option value="all">Semua Kelas / Rombel</option>
              {data?.filter_options.class_groups.map(c => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </FilterSelect>

            {/* Filter Mata Pelajaran (Tab Sesi) */}
            {activeTab === 'sessions' && (
              <FilterSelect
                label="Mapel"
                value={selectedSubjectId}
                onChange={setSelectedSubjectId}
              >
                <option value="all">Semua Mata Pelajaran</option>
                {data?.filter_options.subjects.map(s => (
                  <option key={s.id} value={String(s.id)}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </FilterSelect>
            )}

            {/* Filter Status Sesi (Tab Sesi) */}
            {activeTab === 'sessions' && (
              <FilterSelect
                label="Status"
                value={selectedStatus}
                onChange={setSelectedStatus}
              >
                <option value="all">Semua Status Sesi</option>
                <option value="open">Buka (Sedang Berjalan)</option>
                <option value="closed">Ditutup (Selesai)</option>
                <option value="draft">Draf (Terjadwal)</option>
              </FilterSelect>
            )}

            {/* Filter Tingkat Risiko (Tab Siswa) */}
            {activeTab === 'students' && (
              <FilterSelect
                label="Risiko"
                value={selectedRisk}
                onChange={setSelectedRisk}
              >
                <option value="all">Semua Siswa</option>
                <option value="at_risk">Perlu Perhatian (Alpa ≥ 3)</option>
                <option value="low_presence">Kehadiran Rendah (&lt; 75%)</option>
              </FilterSelect>
            )}

            {/* Periode Tanggal (Tab Sesi) */}
            {activeTab === 'sessions' && (
              <div className="flex items-center gap-1.5 xl:col-span-2">
                <span className="whitespace-nowrap text-[11px] font-medium text-slate-500">
                  Tanggal:
                </span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={e => setFromDate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-700 shadow-sm outline-none focus:border-blue-500"
                />
                <span className="text-xs text-slate-400">s/d</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={e => setToDate(e.target.value)}
                  className="h-9 w-full rounded-lg border border-slate-200 px-2.5 text-xs text-slate-700 shadow-sm outline-none focus:border-blue-500"
                />
              </div>
            )}

            {/* Reset Button */}
            {hasActiveFilters && (
              <div className="flex items-center">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={resetFilters}
                  className="h-9 gap-1.5 text-xs text-rose-600 hover:bg-rose-50 hover:text-rose-700 font-medium"
                >
                  <RotateCcw size={13} />
                  Reset Filter
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Tab Content 1: Sesi Presensi Kelas */}
        {activeTab === 'sessions' && (
          <div className="divide-y divide-slate-100">
            <div className="flex items-center justify-between gap-3 px-5 py-3">
              <p className="text-xs text-slate-500">{Math.min(sessionLimit, filteredSessions.length)} dari {filteredSessions.length} sesi</p>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                Tampilkan
                <select
                  value={sessionLimit}
                  onChange={event => setSessionLimit(Number(event.target.value))}
                  className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                  aria-label="Jumlah sesi presensi yang ditampilkan"
                >
                  <option value={5}>5 data</option>
                  <option value={10}>10 data</option>
                  <option value={25}>25 data</option>
                </select>
              </label>
            </div>
            {loading ? (
              <div className="p-12 text-center text-sm text-slate-400 animate-pulse">
                Memuat sesi presensi...
              </div>
            ) : filteredSessions.length === 0 ? (
              <div className="p-12 text-center text-sm text-slate-400">
                <CalendarCheck2 size={36} className="mx-auto mb-2 text-slate-300" />
                <p className="font-semibold text-slate-700">Tidak ada sesi presensi ditemukan.</p>
                <p className="mt-1 text-xs text-slate-400">
                  Coba sesuaikan kata kunci atau bersihkan filter tanggal/kelas.
                </p>
                {hasActiveFilters && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={resetFilters}
                    className="mt-3 text-xs"
                  >
                    Reset Filter
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-3">
                {filteredSessions.slice(0, sessionLimit).map(session => (
                  <div
                    key={session.id}
                    onClick={() => void openSessionDetail(session.id)}
                    className="group relative flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:border-blue-400 hover:shadow-md cursor-pointer"
                  >
                    <div>
                      {/* Top Badges */}
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] font-semibold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md">
                          {session.classroom?.teaching_assignment?.class_group?.name ?? 'Kelas'}
                        </span>
                        <SessionStatusBadge status={session.status} />
                      </div>

                      {/* Title */}
                      <h3 className="mt-2 text-sm font-semibold text-slate-900 group-hover:text-blue-600 line-clamp-1">
                        {session.title}
                      </h3>

                      {/* Mapel & Guru */}
                      <p className="mt-1 text-xs text-slate-500 line-clamp-1">
                        {session.classroom?.teaching_assignment?.subject?.name ?? 'Mata Pelajaran'} •{' '}
                        {session.creator?.name ?? 'Guru Pengampu'}
                      </p>

                      {/* Waktu Pelaksanaan */}
                      <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500">
                        <Clock3 size={13} className="text-slate-400 shrink-0" />
                        <span>{formatDateTime(session.opens_at)}</span>
                      </div>
                    </div>

                    {/* Breakdown Status Kehadiran */}
                    <div className="mt-4 border-t border-slate-100 pt-3">
                      <div className="grid grid-cols-4 gap-1 text-center text-[10px]">
                        <div className="rounded-lg bg-emerald-50 py-1 font-semibold text-emerald-700">
                          {session.breakdown.present} Hadir
                        </div>
                        <div className="rounded-lg bg-amber-50 py-1 font-semibold text-amber-700">
                          {session.breakdown.late} Lambat
                        </div>
                        <div className="rounded-lg bg-sky-50 py-1 font-semibold text-sky-700">
                          {session.breakdown.sick + session.breakdown.permission} Izin/Skt
                        </div>
                        <div
                          className={`rounded-lg py-1 font-semibold ${
                            session.breakdown.absent > 0
                              ? 'bg-rose-100 text-rose-700 font-bold'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {session.breakdown.absent} Alpa
                        </div>
                      </div>

                      <div className="mt-2.5 flex items-center justify-between text-[11px] text-slate-400">
                        <span>{session.records_count} siswa terdata</span>
                        <span className="font-semibold text-blue-600 group-hover:underline">
                          Lihat Detail Roster &rarr;
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab Content 2: Rekapitulasi Siswa */}
        {activeTab === 'students' && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-400 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">NIS</th>
                  <th className="px-5 py-3.5">Nama Siswa</th>
                  <th className="px-5 py-3.5">Kelas</th>
                  <th className="px-4 py-3.5 text-center">Total</th>
                  <th className="px-3 py-3.5 text-center text-emerald-600">H</th>
                  <th className="px-3 py-3.5 text-center text-amber-600">T</th>
                  <th className="px-3 py-3.5 text-center text-sky-600">S</th>
                  <th className="px-3 py-3.5 text-center text-violet-600">I</th>
                  <th className="px-3 py-3.5 text-center text-rose-600">A</th>
                  <th className="px-5 py-3.5 text-center">% Hadir</th>
                  <th className="px-5 py-3.5">Status Risiko</th>
                  <th className="px-5 py-3.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={12} className="p-8 text-center text-slate-400 animate-pulse">
                      Memuat rekapitulasi siswa...
                    </td>
                  </tr>
                ) : filteredStudents.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="p-10 text-center text-slate-400">
                      Tidak ada data siswa yang cocok dengan filter.
                    </td>
                  </tr>
                ) : (
                  filteredStudents.map(stu => (
                    <tr
                      key={stu.id}
                      className="hover:bg-slate-50/70 transition group"
                    >
                      <td className="px-5 py-3.5 font-mono text-xs text-slate-500">{stu.nis}</td>
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => void openStudentHistory(stu.id)}
                          className="font-semibold text-slate-900 hover:text-blue-600 text-left cursor-pointer group-hover:underline"
                        >
                          {stu.name}
                        </button>
                        <div className="text-[11px] text-slate-400">{stu.email}</div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        {stu.class_group_name}
                      </td>
                      <td className="px-4 py-3.5 text-center font-medium text-slate-700">
                        {stu.total_sessions}
                      </td>
                      <td className="px-3 py-3.5 text-center font-semibold text-emerald-600">
                        {stu.present}
                      </td>
                      <td className="px-3 py-3.5 text-center font-medium text-amber-600">
                        {stu.late}
                      </td>
                      <td className="px-3 py-3.5 text-center text-sky-600">{stu.sick}</td>
                      <td className="px-3 py-3.5 text-center text-violet-600">{stu.permission}</td>
                      <td
                        className={`px-3 py-3.5 text-center font-bold ${
                          stu.absent > 0 ? 'text-rose-600 bg-rose-50/60' : 'text-slate-400'
                        }`}
                      >
                        {stu.absent}
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <div className="flex flex-col items-center">
                          <span
                            className={`text-xs font-bold ${
                              stu.attendance_percentage < 75
                                ? 'text-rose-600'
                                : stu.attendance_percentage < 85
                                  ? 'text-amber-600'
                                  : 'text-emerald-600'
                            }`}
                          >
                            {stu.attendance_percentage}%
                          </span>
                          <div className="mt-1 h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                            <div
                              className={`h-full ${
                                stu.attendance_percentage < 75
                                  ? 'bg-rose-500'
                                  : stu.attendance_percentage < 85
                                    ? 'bg-amber-500'
                                    : 'bg-emerald-500'
                              }`}
                              style={{ width: `${Math.min(100, stu.attendance_percentage)}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        {stu.is_at_risk ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700 border border-rose-200">
                            <AlertTriangle size={11} />
                            Alpa &ge; 3 (Perhatian)
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                            Baik
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Quick WhatsApp Link to Parent */}
                          {stu.parent_phone && (
                            <a
                              href={`https://wa.me/${formatWaNumber(stu.parent_phone)}?text=${encodeURIComponent(
                                `Halo Bapak/Ibu wali dari ${stu.name}, kami menginformasikan laporan presensi ananda di sekolah dengan catatan: ${stu.absent} kali alpa dan tingkat kehadiran ${stu.attendance_percentage}%. Terima kasih.`,
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-emerald-600 hover:bg-emerald-50 transition"
                              title={`Kirim WA ke Orang Tua (${stu.parent_name ?? 'Wali'})`}
                            >
                              <MessageCircle size={15} />
                            </a>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => void openStudentHistory(stu.id)}
                            className="h-8 gap-1 text-xs text-blue-600 hover:bg-blue-50"
                          >
                            <Eye size={13} />
                            Detail
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* MODAL 1: Detail Sesi Presensi */}
      {selectedSessionId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
          onMouseDown={() => setSelectedSessionId(null)}
        >
          <div
            className="relative flex max-h-[92vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl"
            onMouseDown={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-200 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-blue-50 px-2 py-0.5 font-mono text-xs font-semibold text-blue-600">
                    {sessionDetail?.session.classroom?.teaching_assignment?.class_group?.name ??
                      'Kelas'}
                  </span>
                  {sessionDetail && (
                    <SessionStatusBadge status={sessionDetail.session.status} />
                  )}
                </div>
                <h2 className="mt-1.5 text-lg font-bold text-slate-900">
                  {sessionDetail?.session.title ?? 'Detail Sesi Presensi'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {sessionDetail?.session.classroom?.teaching_assignment?.subject?.name ??
                    'Mata Pelajaran'}{' '}
                  • Guru: {sessionDetail?.session.creator?.name ?? '—'} • Dibuka:{' '}
                  {sessionDetail ? formatDateTime(sessionDetail.session.opens_at) : '...'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSessionId(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {loadingSession ? (
                <div className="py-16 text-center text-sm text-slate-400 animate-pulse">
                  Memuat data roster sesi...
                </div>
              ) : sessionDetail ? (
                <>
                  {/* Summary Bar */}
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-6 rounded-xl bg-slate-50 p-3 text-center text-xs">
                    <div>
                      <p className="text-slate-400 font-medium text-[11px]">Total Siswa</p>
                      <p className="mt-0.5 text-base font-bold text-slate-800">
                        {sessionDetail.summary.total}
                      </p>
                    </div>
                    <div>
                      <p className="text-emerald-600 font-medium text-[11px]">Hadir</p>
                      <p className="mt-0.5 text-base font-bold text-emerald-700">
                        {sessionDetail.summary.present}
                      </p>
                    </div>
                    <div>
                      <p className="text-amber-600 font-medium text-[11px]">Terlambat</p>
                      <p className="mt-0.5 text-base font-bold text-amber-700">
                        {sessionDetail.summary.late}
                      </p>
                    </div>
                    <div>
                      <p className="text-sky-600 font-medium text-[11px]">Sakit</p>
                      <p className="mt-0.5 text-base font-bold text-sky-700">
                        {sessionDetail.summary.sick}
                      </p>
                    </div>
                    <div>
                      <p className="text-violet-600 font-medium text-[11px]">Izin</p>
                      <p className="mt-0.5 text-base font-bold text-violet-700">
                        {sessionDetail.summary.permission}
                      </p>
                    </div>
                    <div>
                      <p className="text-rose-600 font-medium text-[11px]">Alpa</p>
                      <p className="mt-0.5 text-base font-bold text-rose-700">
                        {sessionDetail.summary.absent}
                      </p>
                    </div>
                  </div>

                  {/* Roster Table */}
                  <div className="mt-5 overflow-hidden rounded-xl border border-slate-200">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 uppercase tracking-wide text-slate-400 font-semibold border-b border-slate-200">
                        <tr>
                          <th className="px-4 py-2.5">NIS</th>
                          <th className="px-4 py-2.5">Nama Siswa</th>
                          <th className="px-4 py-2.5">Status</th>
                          <th className="px-4 py-2.5">Waktu / Metode</th>
                          <th className="px-4 py-2.5">Koreksi Status (Admin)</th>
                          <th className="px-4 py-2.5 text-right">Kontak</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sessionDetail.roster.map(r => (
                          <tr key={r.student.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3 font-mono text-slate-500">
                              {r.student.nis}
                            </td>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => void openStudentHistory(r.student.id)}
                                className="font-semibold text-slate-800 hover:text-blue-600 text-left cursor-pointer hover:underline"
                              >
                                {r.student.name}
                              </button>
                            </td>
                            <td className="px-4 py-3">
                              <RecordStatusBadge status={r.record?.status ?? 'unrecorded'} />
                            </td>
                            <td className="px-4 py-3 text-slate-500">
                              {r.record?.checked_in_at ? (
                                <div>
                                  <span className="font-medium text-slate-700">
                                    {new Date(r.record.checked_in_at).toLocaleTimeString('id-ID', {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                      hour12: false,
                                    })}
                                  </span>
                                  <span className="ml-1 text-[10px] text-slate-400">
                                    ({r.record.method})
                                  </span>
                                </div>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td className="px-4 py-3">
                              <select
                                disabled={updatingRecordId === r.student.id}
                                value={r.record?.status ?? ''}
                                onChange={e => {
                                  if (e.target.value) {
                                    void handleUpdateRecord(r.student.id, e.target.value)
                                  }
                                }}
                                className="h-7 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 outline-none focus:border-blue-500"
                              >
                                <option value="">Ubah Status...</option>
                                <option value="present">Hadir</option>
                                <option value="late">Terlambat</option>
                                <option value="sick">Sakit</option>
                                <option value="permission">Izin</option>
                                <option value="dispensation">Dispensasi</option>
                                <option value="absent">Alpa</option>
                              </select>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="flex items-center justify-end gap-1">
                                {r.student.parent_phone && (
                                  <a
                                    href={`https://wa.me/${formatWaNumber(r.student.parent_phone)}?text=${encodeURIComponent(
                                      `Halo Bapak/Ibu wali dari ${r.student.name}, terkait sesi presensi ${sessionDetail.session.title}: ananda tercatat ${r.record?.status ?? 'belum hadir'}.`,
                                    )}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-emerald-600 hover:bg-emerald-50 transition"
                                    title={`Kirim WA ke Orang Tua (${r.student.parent_name ?? 'Wali'})`}
                                  >
                                    <MessageCircle size={14} />
                                  </a>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : null}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end border-t border-slate-100 p-4">
              <Button variant="secondary" onClick={() => setSelectedSessionId(null)}>
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Detail Riwayat Siswa */}
      {selectedStudentId !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm"
          onMouseDown={() => setSelectedStudentId(null)}
        >
          <div
            className="relative flex max-h-[92vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-2xl"
            onMouseDown={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-200 p-5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600">
                  Kartu Presensi Siswa
                </p>
                <h2 className="mt-1 text-xl font-bold text-slate-900">
                  {studentHistory?.student.name ?? 'Riwayat Kehadiran Siswa'}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  NIS: {studentHistory?.student.nis} • Kelas:{' '}
                  {studentHistory?.student.class_group_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudentId(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {loadingStudent ? (
                <div className="py-16 text-center text-sm text-slate-400 animate-pulse">
                  Memuat riwayat kehadiran siswa...
                </div>
              ) : studentHistory ? (
                <>
                  {/* Alert Siswa Berisiko */}
                  {studentHistory.summary.is_at_risk && (
                    <div className="mb-4 flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800">
                      <AlertTriangle size={18} className="shrink-0 text-rose-600" />
                      <div>
                        <b>Peringatan Kehadiran Siswa:</b> Siswa ini telah memiliki{' '}
                        {studentHistory.summary.absent} kali Alpa atau tingkat kehadiran di bawah
                        75%. Disarankan konfirmasi segera ke orang tua/wali murid.
                      </div>
                    </div>
                  )}

                  {/* Profile & Contacts Card */}
                  <div className="grid gap-3 sm:grid-cols-2 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-xs">
                    <div>
                      <p className="font-semibold text-slate-700">Kontak Siswa:</p>
                      <p className="mt-1 text-slate-600">
                        Email: {studentHistory.student.email}
                      </p>
                      <p className="text-slate-600">
                        No. HP / WA:{' '}
                        {studentHistory.student.phone ? (
                          <a
                            href={`https://wa.me/${formatWaNumber(studentHistory.student.phone)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-emerald-600 hover:underline"
                          >
                            {studentHistory.student.phone}
                          </a>
                        ) : (
                          '—'
                        )}
                      </p>
                    </div>

                    <div>
                      <p className="font-semibold text-slate-700">Kontak Orang Tua / Wali:</p>
                      <p className="mt-1 text-slate-600">
                        Nama:{' '}
                        {studentHistory.student.parent_name ?? '—'}
                      </p>
                      <p className="text-slate-600">
                        No. HP / WA:{' '}
                        {studentHistory.student.parent_phone ? (
                          <a
                            href={`https://wa.me/${formatWaNumber(
                              studentHistory.student.parent_phone,
                            )}?text=${encodeURIComponent(
                              `Halo Bapak/Ibu wali dari ${studentHistory.student.name}, kami menginformasikan laporan presensi ananda di sekolah dengan total ${studentHistory.summary.absent} alpa dan tingkat kehadiran ${studentHistory.summary.attendance_percentage}%.`,
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-medium text-emerald-600 hover:underline"
                          >
                            {studentHistory.student.parent_phone}
                          </a>
                        ) : (
                          '—'
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Stat Summary */}
                  <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-6 rounded-xl bg-slate-50 p-3 text-center text-xs">
                    <div>
                      <p className="text-slate-400 font-medium text-[11px]">Total Sesi</p>
                      <p className="mt-0.5 text-base font-bold text-slate-800">
                        {studentHistory.summary.total_sessions}
                      </p>
                    </div>
                    <div>
                      <p className="text-emerald-600 font-medium text-[11px]">Hadir</p>
                      <p className="mt-0.5 text-base font-bold text-emerald-700">
                        {studentHistory.summary.present}
                      </p>
                    </div>
                    <div>
                      <p className="text-amber-600 font-medium text-[11px]">Terlambat</p>
                      <p className="mt-0.5 text-base font-bold text-amber-700">
                        {studentHistory.summary.late}
                      </p>
                    </div>
                    <div>
                      <p className="text-sky-600 font-medium text-[11px]">Sakit</p>
                      <p className="mt-0.5 text-base font-bold text-sky-700">
                        {studentHistory.summary.sick}
                      </p>
                    </div>
                    <div>
                      <p className="text-violet-600 font-medium text-[11px]">Izin</p>
                      <p className="mt-0.5 text-base font-bold text-violet-700">
                        {studentHistory.summary.permission}
                      </p>
                    </div>
                    <div>
                      <p className="text-rose-600 font-medium text-[11px]">Alpa</p>
                      <p className="mt-0.5 text-base font-bold text-rose-700">
                        {studentHistory.summary.absent}
                      </p>
                    </div>
                  </div>

                  {/* Progress Bar Persentase */}
                  <div className="mt-4 rounded-xl border border-slate-200 p-3.5">
                    <div className="flex items-center justify-between text-xs font-semibold">
                      <span>Persentase Kehadiran</span>
                      <span
                        className={
                          studentHistory.summary.attendance_percentage < 75
                            ? 'text-rose-600 font-bold'
                            : 'text-emerald-600'
                        }
                      >
                        {studentHistory.summary.attendance_percentage}%
                      </span>
                    </div>
                    <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full ${
                          studentHistory.summary.attendance_percentage < 75
                            ? 'bg-rose-500'
                            : studentHistory.summary.attendance_percentage < 85
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                        }`}
                        style={{
                          width: `${Math.min(
                            100,
                            studentHistory.summary.attendance_percentage,
                          )}%`,
                        }}
                      />
                    </div>
                  </div>

                  {/* History Log Table */}
                  <div className="mt-5">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                      Log Riwayat Seluruh Sesi Pembelajaran
                    </h4>
                    <div className="overflow-hidden rounded-xl border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 uppercase tracking-wide text-slate-400 font-semibold border-b border-slate-200">
                          <tr>
                            <th className="px-4 py-2.5">Waktu Sesi</th>
                            <th className="px-4 py-2.5">Mata Pelajaran</th>
                            <th className="px-4 py-2.5">Judul Sesi</th>
                            <th className="px-4 py-2.5">Status</th>
                            <th className="px-4 py-2.5">Jam Masuk</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {studentHistory.history.length === 0 ? (
                            <tr>
                              <td colSpan={5} className="p-6 text-center text-slate-400">
                                Belum ada riwayat sesi.
                              </td>
                            </tr>
                          ) : (
                            studentHistory.history.map(item => (
                              <tr key={item.session_id} className="hover:bg-slate-50/70">
                                <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                                  {formatDateTime(item.opens_at)}
                                </td>
                                <td className="px-4 py-3 font-semibold text-slate-800">
                                  {item.subject_name}
                                </td>
                                <td className="px-4 py-3 text-slate-600">{item.session_title}</td>
                                <td className="px-4 py-3">
                                  <RecordStatusBadge status={item.status} />
                                </td>
                                <td className="px-4 py-3 text-slate-500">
                                  {item.checked_in_at
                                    ? new Date(item.checked_in_at).toLocaleTimeString('id-ID', {
                                        hour: '2-digit',
                                        minute: '2-digit',
                                        hour12: false,
                                      })
                                    : '—'}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end border-t border-slate-100 p-4">
              <Button variant="secondary" onClick={() => setSelectedStudentId(null)}>
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  )
}

function MetricCard({
  icon,
  value,
  label,
  sublabel,
  tone = 'blue',
  highlight = false,
}: {
  icon: React.ReactNode
  value: number | string
  label: string
  sublabel?: string
  tone?: 'blue' | 'emerald' | 'amber' | 'rose' | 'sky' | 'slate'
  highlight?: boolean
}) {
  const bgMap = {
    blue: 'bg-blue-50/80',
    emerald: 'bg-emerald-50/80',
    amber: 'bg-amber-50/80',
    rose: 'bg-rose-50/80',
    sky: 'bg-sky-50/80',
    slate: 'bg-slate-50/80',
  }

  return (
    <Card
      className={`p-4 transition shadow-sm ${
        highlight ? 'border-rose-300 ring-2 ring-rose-100 bg-rose-50/30' : ''
      }`}
    >
      <div className="flex items-center gap-3">
        <div className={`grid h-10 w-10 place-items-center rounded-xl ${bgMap[tone]}`}>
          {icon}
        </div>
        <div>
          <div className="text-2xl font-bold tracking-tight text-slate-900">{value}</div>
          <p className="text-xs font-semibold text-slate-700">{label}</p>
        </div>
      </div>
      {sublabel && <p className="mt-2 text-[11px] text-slate-400 line-clamp-1">{sublabel}</p>}
    </Card>
  )
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  children: React.ReactNode
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="whitespace-nowrap text-[11px] font-medium text-slate-500">{label}:</span>
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 shadow-sm outline-none transition focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
      >
        {children}
      </select>
    </div>
  )
}

function SessionStatusBadge({ status }: { status: string }) {
  if (status === 'open') {
    return (
      <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 border border-emerald-200">
        BUKA
      </span>
    )
  }
  if (status === 'closed') {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-600">
        DITUTUP
      </span>
    )
  }
  return (
    <span className="inline-flex items-center rounded-full bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold text-amber-700 border border-amber-200">
      DRAF
    </span>
  )
}

function RecordStatusBadge({ status }: { status: string }) {
  switch (status) {
    case 'present':
      return (
        <span className="inline-flex items-center rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
          Hadir
        </span>
      )
    case 'late':
      return (
        <span className="inline-flex items-center rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
          Terlambat
        </span>
      )
    case 'sick':
      return (
        <span className="inline-flex items-center rounded-md bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
          Sakit
        </span>
      )
    case 'permission':
      return (
        <span className="inline-flex items-center rounded-md bg-violet-50 px-2 py-0.5 text-[11px] font-semibold text-violet-700">
          Izin
        </span>
      )
    case 'dispensation':
      return (
        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
          Dispensasi
        </span>
      )
    case 'absent':
      return (
        <span className="inline-flex items-center rounded-md bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">
          Alpa
        </span>
      )
    default:
      return (
        <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-400">
          Belum
        </span>
      )
  }
}

function formatDateTime(val?: string | null): string {
  if (!val) return '—'
  const date = new Date(val)
  if (isNaN(date.getTime())) return String(val)

  return date.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function formatWaNumber(phone?: string | null): string {
  if (!phone) return ''
  const cleaned = String(phone).replace(/[^0-9]/g, '')
  if (cleaned.startsWith('0')) return '62' + cleaned.slice(1)
  return cleaned
}
