import { useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock3,
  ExternalLink,
  File,
  FileCheck2,
  FileText,
  HelpCircle,
  Layers3,
  Link2,
  MessageCircle,
  Search,
  Upload,
  UserCheck,
  Users,
  Video,
  X,
  Eye,
  SlidersHorizontal
} from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge, Button, Card, Input } from '@/components/ui'
import {
  classroomApi,
  type EnrolledStudentItem,
  type MonitoredClassroom,
  type MonitoringFilterOptions,
  type MonitoringSummary
} from '@/features/classroom/api'

export default function AdminClassroomMonitoring() {
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [classrooms, setClassrooms] = useState<MonitoredClassroom[]>([])
  const [summary, setSummary] = useState<MonitoringSummary | null>(null)
  const [filterOptions, setFilterOptions] = useState<MonitoringFilterOptions | null>(null)

  // Filters
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all')
  const [subjectId, setSubjectId] = useState<number>(0)
  const [teacherId, setTeacherId] = useState<number>(0)
  const [academicYearId, setAcademicYearId] = useState<number>(0)
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid')

  // Inspection Modal State
  const [inspectId, setInspectId] = useState<number | null>(null)
  const [inspectDetail, setInspectDetail] = useState<MonitoredClassroom | null>(null)
  const [inspectLoading, setInspectLoading] = useState(false)
  const [inspectTab, setInspectTab] = useState<'materials' | 'assignments' | 'quizzes' | 'students'>('materials')

  async function loadData() {
    setLoading(true)
    setError('')
    try {
      const res = await classroomApi.admin.monitoring({
        search: search.trim() || undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        subject_id: subjectId || undefined,
        teacher_id: teacherId || undefined,
        academic_year_id: academicYearId || undefined,
        from_date: fromDate || undefined,
        to_date: toDate || undefined,
      })
      setSummary(res.data.summary)
      if (res.data.filter_options) {
        setFilterOptions(res.data.filter_options)
      }
      setClassrooms(res.data.classrooms)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat monitoring pembelajaran.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [statusFilter, subjectId, teacherId, academicYearId, fromDate, toDate])

  function resetFilters() {
    setSearch('')
    setStatusFilter('all')
    setSubjectId(0)
    setTeacherId(0)
    setAcademicYearId(0)
    setFromDate('')
    setToDate('')
  }

  async function openInspection(id: number) {
    setInspectId(id)
    setInspectLoading(true)
    setInspectTab('materials')
    try {
      const res = await classroomApi.admin.detail(id)
      setInspectDetail(res.data)
    } catch (e) {
      alert(e instanceof Error ? e.message : 'Gagal memuat detail kelas.')
      setInspectId(null)
    } finally {
      setInspectLoading(false)
    }
  }

  function closeInspection() {
    setInspectId(null)
    setInspectDetail(null)
  }

  // Quick whatsapp link formatter
  function getWhatsAppUrl(phone?: string | null) {
    if (!phone) return null
    const cleaned = String(phone).replace(/[^0-9]/g, '')
    if (!cleaned) return null
    const formatted = cleaned.startsWith('0') ? '62' + cleaned.slice(1) : cleaned
    return `https://wa.me/${formatted}`
  }

  return (
    <AppShell title="Monitoring Pembelajaran">
      <PageHeader
        title="Monitoring Kelas Digital & Materi Guru"
        description="Pantau seluruh kelas pembelajaran digital, ketersediaan materi bab, tugas, serta evaluasi yang disiapkan oleh dewan guru."
      />

      {error && (
        <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Summary Stat Cards */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Stat
          icon={<BookOpen size={18} />}
          title="Total Kelas Digital"
          value={summary?.total_classrooms ?? 0}
          subtitle={`${summary?.published_classrooms ?? 0} Terbit • ${summary?.draft_classrooms ?? 0} Draf`}
        />
        <Stat
          icon={<Layers3 size={18} />}
          title="Modul & Bab Ajar"
          value={summary?.total_materials ?? 0}
          subtitle={`Di ${summary?.total_sections ?? 0} Bab/Chapter`}
        />
        <Stat
          icon={<FileCheck2 size={18} />}
          title="Tugas & Kuis Evaluasi"
          value={(summary?.total_assignments ?? 0) + (summary?.total_quizzes ?? 0)}
          subtitle={`${summary?.total_assignments ?? 0} Tugas • ${summary?.total_quizzes ?? 0} Kuis`}
        />
        <Stat
          icon={<UserCheck size={18} />}
          title="Keaktifan Guru Digital"
          value={`${summary?.active_teachers_count ?? 0} / ${summary?.assigned_teachers_count ?? 0}`}
          subtitle={
            summary?.assigned_teachers_count
              ? `${Math.round(((summary.active_teachers_count ?? 0) / summary.assigned_teachers_count) * 100)}% guru aktif`
              : 'Belum ada penugasan'
          }
        />
      </div>

      {/* Toolbar Filter & Pencarian */}
      <Card className="mt-6 p-4 space-y-3">
        {/* Row 1: Search, Status, & View Mode Switcher */}
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-3">
            <div className="relative w-full sm:w-72">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={e => setSearch(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && void loadData()}
                className="pl-9 text-xs"
                placeholder="Cari kelas, kode, atau guru..."
              />
            </div>
            <Button size="sm" variant="secondary" onClick={() => void loadData()}>
              Cari
            </Button>
            <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50/80 p-1 text-xs">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  statusFilter === 'all' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Semua ({summary?.total_classrooms ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('published')}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  statusFilter === 'published' ? 'bg-white text-emerald-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Terbit ({summary?.published_classrooms ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('draft')}
                className={`rounded-lg px-2.5 py-1 font-medium transition ${
                  statusFilter === 'draft' ? 'bg-white text-amber-700 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Draf ({summary?.draft_classrooms ?? 0})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={viewMode === 'grid' ? 'primary' : 'ghost'}
              onClick={() => setViewMode('grid')}
            >
              Grid
            </Button>
            <Button
              size="sm"
              variant={viewMode === 'table' ? 'primary' : 'ghost'}
              onClick={() => setViewMode('table')}
            >
              Tabel
            </Button>
          </div>
        </div>

        {/* Row 2: Detailed Filters (Tahun Ajaran, Mata Pelajaran, Nama Guru, Periode Tanggal) */}
        <div className="grid gap-3 pt-3 border-t border-slate-100 sm:grid-cols-2 lg:grid-cols-4">
          {/* Filter 1: Tahun Ajaran */}
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">Tahun Ajaran</label>
            <select
              value={academicYearId}
              onChange={e => setAcademicYearId(Number(e.target.value))}
              className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-700 outline-none focus:border-blue-500"
            >
              <option value={0}>Semua Tahun Ajaran</option>
              {filterOptions?.academic_years?.map(y => (
                <option key={y.id} value={y.id}>
                  {y.name} {y.is_active ? '(Aktif)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Filter 2: Mata Pelajaran */}
          <div className="min-w-0">
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">Mata Pelajaran</label>
            <select
              value={subjectId}
              onChange={e => setSubjectId(Number(e.target.value))}
              className="h-9 w-full truncate rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-700 outline-none focus:border-blue-500"
            >
              <option value={0}>Semua Mata Pelajaran</option>
              {filterOptions?.subjects?.map(s => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Filter 3: Nama Guru */}
          <div className="min-w-0">
            <label className="mb-1 block text-[11px] font-semibold text-slate-500">Nama Guru Pengampu</label>
            <select
              value={teacherId}
              onChange={e => setTeacherId(Number(e.target.value))}
              className="h-9 w-full truncate rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-700 outline-none focus:border-blue-500"
            >
              <option value={0}>Semua Guru</option>
              {filterOptions?.teachers?.map(t => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          {/* Filter 4: Periode Tanggal */}
          <div className="min-w-0">
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-semibold text-slate-500">Periode Dibuat</label>
              {(academicYearId !== 0 || subjectId !== 0 || teacherId !== 0 || fromDate || toDate || search || statusFilter !== 'all') && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="text-[10px] font-semibold text-blue-600 hover:underline"
                >
                  Reset Filter
                </button>
              )}
            </div>
            <div className="flex items-center gap-1 min-w-0">
              <Input
                type="date"
                value={fromDate}
                onChange={e => setFromDate(e.target.value)}
                className="h-9 px-1.5 text-[11px] min-w-0 flex-1"
                title="Dari Tanggal"
              />
              <span className="text-slate-400 text-xs shrink-0">s/d</span>
              <Input
                type="date"
                value={toDate}
                onChange={e => setToDate(e.target.value)}
                className="h-9 px-1.5 text-[11px] min-w-0 flex-1"
                title="Sampai Tanggal"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Content Area: Grid vs Table */}
      {loading ? (
        <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <Card key={i} className="h-60 animate-pulse bg-slate-100" />
          ))}
        </div>
      ) : !classrooms.length ? (
        <Card className="mt-6 border-dashed p-12 text-center shadow-none">
          <BookOpen className="mx-auto text-slate-300" size={36} />
          <h3 className="mt-3 text-base font-semibold text-slate-800">Tidak ada kelas digital yang sesuai</h3>
          <p className="mt-1 text-xs text-slate-500">
            Coba ubah kata kunci pencarian atau filter status terbit di atas.
          </p>
        </Card>
      ) : viewMode === 'grid' ? (
        <div className="mt-6 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {classrooms.map(c => {
            const teacher = c.teaching_assignment?.teacher
            const waUrl = getWhatsAppUrl(teacher?.phone)
            const subject = c.teaching_assignment?.subject
            const classGroup = c.teaching_assignment?.class_group
            const semester = c.teaching_assignment?.semester

            return (
              <Card key={c.id} className="flex flex-col overflow-hidden p-0 transition hover:shadow-md border border-slate-200/90 shadow-2xs">
                {/* Header Card */}
                <div className="bg-[#0D1B36] p-4 text-white dashboard-grid">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="rounded-md bg-white/10 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-blue-200">
                        {c.code || subject?.code || 'MAPEL'}
                      </span>
                      <h3 className="mt-1.5 text-base font-semibold leading-snug text-white">{c.title}</h3>
                      <p className="mt-0.5 text-xs text-slate-300">
                        {classGroup?.name ?? 'Rombel'}{classGroup?.academicYear ? ` (${classGroup.academicYear.name})` : ''} • {semester?.name ?? 'Semester'}
                      </p>
                    </div>
                    <Badge tone={c.status === 'published' ? 'green' : 'amber'}>
                      {c.status === 'published' ? 'Terbit' : 'Draf'}
                    </Badge>
                  </div>
                </div>

                {/* Body Content */}
                <div className="flex flex-1 flex-col p-4">
                  {/* Teacher Info */}
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Guru Pengampu</p>
                      <p className="font-semibold text-slate-800 text-xs sm:text-sm">{teacher?.name ?? 'Belum ditentukan'}</p>
                    </div>
                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-7 items-center gap-1.5 rounded-lg bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-700 transition hover:bg-emerald-100"
                        title="Hubungi Guru via WhatsApp"
                      >
                        <MessageCircle size={13} />
                        <span>Chat WA</span>
                      </a>
                    )}
                  </div>

                  {/* Metrics Badge row */}
                  <div className="mt-3 grid grid-cols-4 gap-1.5 text-center text-xs">
                    <div className="rounded-lg bg-slate-50 p-1.5">
                      <span className="block text-sm font-bold text-slate-800">{c.sections_count ?? 0}</span>
                      <span className="text-[10px] text-slate-500">Bab</span>
                    </div>
                    <div className="rounded-lg bg-blue-50/70 p-1.5 text-blue-900">
                      <span className="block text-sm font-bold">{c.materials_count ?? 0}</span>
                      <span className="text-[10px]">Materi</span>
                    </div>
                    <div className="rounded-lg bg-purple-50/70 p-1.5 text-purple-900">
                      <span className="block text-sm font-bold">{c.assignments_count ?? 0}</span>
                      <span className="text-[10px]">Tugas</span>
                    </div>
                    <div className="rounded-lg bg-amber-50/70 p-1.5 text-amber-900">
                      <span className="block text-sm font-bold">{c.quizzes_count ?? 0}</span>
                      <span className="text-[10px]">Kuis</span>
                    </div>
                  </div>

                  {c.description && (
                    <p className="mt-2.5 line-clamp-2 text-xs text-slate-500 leading-relaxed">
                      {c.description}
                    </p>
                  )}

                  <div className="mt-2.5 flex items-center justify-between text-[10px] text-slate-400">
                    <span>Dibuat: {c.created_at ? new Date(c.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}</span>
                    {classGroup?.academicYear && <span className="font-medium text-slate-500">TA {classGroup.academicYear.name}</span>}
                  </div>

                  {/* Action Button */}
                  <div className="mt-auto pt-3">
                    <Button
                      variant="secondary"
                      className="w-full text-xs h-9"
                      onClick={() => void openInspection(c.id)}
                    >
                      <Eye size={13} className="mr-1.5" />
                      Inspeksi Materi & Evaluasi
                    </Button>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      ) : (
        <Card className="mt-6 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[850px] text-sm">
              <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-5 py-3">Mata Pelajaran & Kelas</th>
                  <th className="px-5 py-3">Rombel / Tahun Ajaran</th>
                  <th className="px-5 py-3">Guru Pengampu</th>
                  <th className="px-5 py-3 text-center">Bab</th>
                  <th className="px-5 py-3 text-center">Materi</th>
                  <th className="px-5 py-3 text-center">Tugas & Kuis</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classrooms.map(c => {
                  const teacher = c.teaching_assignment?.teacher
                  const waUrl = getWhatsAppUrl(teacher?.phone)
                  return (
                    <tr key={c.id} className="hover:bg-slate-50/60 transition">
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-900">{c.title}</div>
                        <div className="text-xs text-slate-400 font-mono">
                          {c.code || c.teaching_assignment?.subject?.code || 'MAPEL'}
                          {c.created_at ? ` • Dibuat: ${new Date(c.created_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-600">
                        <div className="font-medium text-slate-800">{c.teaching_assignment?.class_group?.name ?? '—'}</div>
                        <div className="text-[11px] text-slate-400">
                          {c.teaching_assignment?.class_group?.academicYear?.name ? `TA ${c.teaching_assignment.class_group.academicYear.name}` : ''} • {c.teaching_assignment?.semester?.name ?? 'Semester'}
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-800 text-xs">{teacher?.name ?? '—'}</span>
                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-emerald-600 hover:text-emerald-700"
                              title="Chat WA Guru"
                            >
                              <MessageCircle size={15} />
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-center text-xs font-semibold text-slate-700">
                        {c.sections_count ?? 0}
                      </td>
                      <td className="px-5 py-3.5 text-center text-xs font-semibold text-blue-700">
                        {c.materials_count ?? 0}
                      </td>
                      <td className="px-5 py-3.5 text-center text-xs text-slate-600">
                        {c.assignments_count ?? 0} Tgs • {c.quizzes_count ?? 0} Kuis
                      </td>
                      <td className="px-5 py-3.5">
                        <Badge tone={c.status === 'published' ? 'green' : 'amber'}>
                          {c.status === 'published' ? 'Terbit' : 'Draf'}
                        </Badge>
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <Button size="sm" variant="ghost" onClick={() => void openInspection(c.id)}>
                          <Eye size={14} className="mr-1" />
                          Inspeksi
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Inspection Modal / Drawer */}
      {inspectId !== null && (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm" onMouseDown={closeInspection}>
          <div
            className="flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl overflow-hidden"
            onMouseDown={e => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-6 py-4 text-white">
              <div>
                <span className="rounded bg-blue-500/20 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-blue-300">
                  Supervisi Kelas Digital
                </span>
                <h3 className="mt-1 text-lg font-bold">
                  {inspectDetail?.title ?? (inspectLoading ? 'Memuat data kelas...' : 'Detail Kelas')}
                </h3>
                <p className="text-xs text-slate-400">
                  {inspectDetail?.teaching_assignment?.subject?.name} • {inspectDetail?.teaching_assignment?.class_group?.name} (Guru: {inspectDetail?.teaching_assignment?.teacher?.name})
                </p>
              </div>
              <Button variant="ghost" size="icon" className="text-white hover:bg-white/10" onClick={closeInspection}>
                <X size={18} />
              </Button>
            </div>

            {/* Modal Tabs Navigation */}
            <div className="flex border-b border-slate-200 bg-slate-50 px-6 pt-2">
              <button
                type="button"
                onClick={() => setInspectTab('materials')}
                className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
                  inspectTab === 'materials'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Bab & Materi ({inspectDetail?.sections?.reduce((acc, s) => acc + (s.materials?.length || 0), 0) ?? inspectDetail?.materials_count ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setInspectTab('assignments')}
                className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
                  inspectTab === 'assignments'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Tugas ({inspectDetail?.assignments?.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setInspectTab('quizzes')}
                className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
                  inspectTab === 'quizzes'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Kuis & Ujian ({inspectDetail?.quizzes?.length ?? 0})
              </button>
              <button
                type="button"
                onClick={() => setInspectTab('students')}
                className={`border-b-2 px-4 py-2.5 text-xs font-semibold transition ${
                  inspectTab === 'students'
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Daftar Siswa ({inspectDetail?.teaching_assignment?.class_group?.enrollments?.length ?? 0})
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6">
              {inspectLoading ? (
                <div className="py-12 text-center text-sm text-slate-500">
                  <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />
                  <p className="mt-3">Memuat struktur pembelajaran...</p>
                </div>
              ) : !inspectDetail ? (
                <p className="py-8 text-center text-sm text-slate-500">Data kelas tidak tersedia.</p>
              ) : (
                <>
                  {/* Tab 1: Materials */}
                  {inspectTab === 'materials' && (
                    <div className="space-y-4">
                      {!inspectDetail.sections?.length ? (
                        <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-400">
                          Guru belum membuat Bab/Chapter pada kelas digital ini.
                        </div>
                      ) : (
                        inspectDetail.sections.map((sec, idx) => (
                          <div key={sec.id} className="rounded-xl border border-slate-200 overflow-hidden">
                            <div className="flex items-center justify-between bg-slate-50 px-4 py-2.5 border-b border-slate-200">
                              <div className="flex items-center gap-2">
                                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-100 text-[10px] font-bold text-blue-700">
                                  {idx + 1}
                                </span>
                                <h4 className="font-semibold text-slate-800 text-sm">{sec.title}</h4>
                              </div>
                              <Badge tone={sec.is_published ? 'green' : 'slate'}>
                                {sec.is_published ? 'Visible' : 'Hidden'}
                              </Badge>
                            </div>
                            <div className="divide-y divide-slate-100 p-2">
                              {!sec.materials?.length ? (
                                <p className="p-3 text-xs text-slate-400 italic">Belum ada materi di dalam bab ini.</p>
                              ) : (
                                sec.materials.map(m => (
                                  <div key={m.id} className="flex items-center justify-between p-2.5 text-xs hover:bg-slate-50 rounded-lg">
                                    <div className="flex items-center gap-3">
                                      <div className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-blue-600">
                                        {renderMaterialIcon(m.type)}
                                      </div>
                                      <div>
                                        <p className="font-medium text-slate-800">{m.title}</p>
                                        <p className="text-[11px] text-slate-400">
                                          Tipe: <span className="uppercase">{m.type}</span>
                                          {m.duration_minutes ? ` • Durasi: ${m.duration_minutes} mnt` : ''}
                                        </p>
                                      </div>
                                    </div>
                                    <Badge tone={m.is_published ? 'green' : 'amber'}>
                                      {m.is_published ? 'Published' : 'Draft'}
                                    </Badge>
                                  </div>
                                ))
                              )}
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* Tab 2: Assignments */}
                  {inspectTab === 'assignments' && (
                    <div className="space-y-3">
                      {!inspectDetail.assignments?.length ? (
                        <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-400">
                          Belum ada tugas yang dibuat untuk kelas ini.
                        </div>
                      ) : (
                        inspectDetail.assignments.map(a => (
                          <div key={a.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-4 hover:bg-slate-50 transition">
                            <div>
                              <p className="font-semibold text-slate-800 text-sm">{a.title}</p>
                              <p className="text-xs text-slate-500 mt-0.5">
                                Tenggat: {a.due_at ? new Date(a.due_at).toLocaleDateString('id-ID', { dateStyle: 'medium' }) : 'Tidak ada tenggat'}
                              </p>
                            </div>
                            <div className="text-right">
                              <span className="inline-flex items-center rounded-full bg-purple-50 px-3 py-1 text-xs font-semibold text-purple-700">
                                {a.submissions_count ?? 0} Pengumpulan
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* Tab 3: Quizzes */}
                  {inspectTab === 'quizzes' && (
                    <div className="space-y-3">
                      {!inspectDetail.quizzes?.length ? (
                        <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-400">
                          Belum ada kuis atau evaluasi ujian untuk kelas ini.
                        </div>
                      ) : (
                        inspectDetail.quizzes.map(q => (
                          <div key={q.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-4 hover:bg-slate-50 transition">
                            <div>
                              <p className="font-semibold text-slate-800 text-sm">{q.title}</p>
                              <p className="text-xs text-slate-500 mt-0.5">
                                Durasi Pengerjaan: {q.duration_minutes} Menit
                              </p>
                            </div>
                            <div className="text-right">
                              <span className="inline-flex items-center rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                                {q.attempts_count ?? 0} Percobaan Siswa
                              </span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}

                  {/* Tab 4: Students */}
                  {inspectTab === 'students' && (
                    <div className="space-y-2">
                      {!inspectDetail.teaching_assignment?.class_group?.enrollments?.length ? (
                        <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-xs text-slate-400">
                          Belum ada siswa yang ditempatkan di rombel ini.
                        </div>
                      ) : (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {inspectDetail.teaching_assignment.class_group.enrollments.map((enr: any, idx: number) => (
                            <div key={enr.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50/60 p-3 text-xs">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-slate-400">{idx + 1}.</span>
                                <div>
                                  <p className="font-semibold text-slate-800">{enr.student?.name}</p>
                                  <p className="text-[11px] text-slate-400">{enr.student?.username} • {enr.student?.email}</p>
                                </div>
                              </div>
                              {enr.student?.phone && (
                                <a
                                  href={getWhatsAppUrl(enr.student.phone) ?? '#'}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-emerald-600 hover:text-emerald-700"
                                  title="WhatsApp Siswa"
                                >
                                  <MessageCircle size={15} />
                                </a>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3">
              <div className="text-xs text-slate-500">
                Status Kelas: <Badge tone={inspectDetail?.status === 'published' ? 'green' : 'amber'}>{inspectDetail?.status === 'published' ? 'Terbit (Siswa Dapat Mengakses)' : 'Draf (Belum Terbit)'}</Badge>
              </div>
              <Button variant="secondary" size="sm" onClick={closeInspection}>
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  )
}

function Stat({ icon, title, value, subtitle }: { icon: React.ReactNode; title: string; value: string | number; subtitle: string }) {
  return (
    <Card className="p-3.5 border border-slate-200/90 shadow-2xs hover:border-slate-300 transition">
      <div className="flex items-center gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600 shadow-2xs">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xl font-bold font-mono tracking-tight text-slate-900 leading-none">
            {value}
          </p>
          <p className="text-xs font-semibold text-slate-700 truncate mt-1">{title}</p>
          <p className="text-[11px] text-slate-400 truncate mt-0.5">{subtitle}</p>
        </div>
      </div>
    </Card>
  )
}

function renderMaterialIcon(type: string) {
  if (type === 'video') return <Video size={16} />
  if (type === 'pdf') return <File size={16} />
  if (type === 'link') return <Link2 size={16} />
  if (type === 'file') return <Upload size={16} />
  return <FileText size={16} />
}
