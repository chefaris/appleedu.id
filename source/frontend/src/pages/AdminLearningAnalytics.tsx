import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Download,
  Eye,
  FileSpreadsheet,
  GraduationCap,
  LoaderCircle,
  Printer,
  RefreshCw,
  Search,
  Send,
  Settings2,
  Undo2,
  UsersRound,
  X,
} from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import { Badge, Button, Card, Progress } from '@/components/ui'
import ReportCardConfigModal from '@/features/grades/ReportCardConfigModal'
import StudentReportCardModal from '@/features/grades/StudentReportCardModal'
import BatchStudentReportsModal from '@/features/grades/BatchStudentReportsModal'
import {
  gradeApi,
  type AdminAnalytics,
  type Gradebook,
  type GradeStudent,
  type ReportCardTemplateConfig,
  type StudentGradeSummary,
} from '@/features/grades/api'
import { exportGradebookToExcel } from '@/features/grades/gradebookExport'
import { useTenant } from '@/TenantContext'

const fmt = (value: number | null | undefined) => (value == null ? '—' : value.toFixed(1))

export default function AdminLearningAnalytics() {
  const { tenant } = useTenant()
  const schoolName = tenant?.name || tenant?.school_name || 'SMK PRATAMA KREATIF MANDIRI'

  const [data, setData] = useState<AdminAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filters
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft' | 'at_risk'>('all')
  const [selectedClassGroup, setSelectedClassGroup] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')

  // Modal Detail Legger Kelas
  const [activeClassroomId, setActiveClassroomId] = useState<number | null>(null)
  const [classDetail, setClassDetail] = useState<Gradebook | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [exportingExcel, setExportingExcel] = useState(false)
  const [studentSearch, setStudentSearch] = useState('')

  // Action & Modal Publikasi & Cetak Rapor
  const [publishingClass, setPublishingClass] = useState(false)
  const [publishingAll, setPublishingAll] = useState(false)
  const [studentReportData, setStudentReportData] = useState<{
    student: {
      id: number
      name: string
      username: string
      nis?: string
      nisn?: string
      class_group_name: string
      homeroom_teacher: string
    }
    items: Array<{
      id: number
      title: string
      subject?: { id: number; name: string; code: string }
      teacher?: { id: number; name: string }
      passing_grade: number
      published: boolean
      final_grade?: {
        final_score: number | null
        letter_grade: string | null
        result_status: string
        assignment_average: number | null
        quiz_average: number | null
      } | null
    }>
  } | null>(null)
  const [loadingStudentReport, setLoadingStudentReport] = useState(false)
  const [showStudentReportModal, setShowStudentReportModal] = useState(false)
  const [showBatchReportsModal, setShowBatchReportsModal] = useState(false)
  const [showConfigModal, setShowConfigModal] = useState(false)
  const [reportTemplate, setReportTemplate] = useState<ReportCardTemplateConfig | null>(null)

  async function handleOpenStudentReport(studentId: number) {
    setLoadingStudentReport(true)
    try {
      const res = await gradeApi.admin.studentReportCard(studentId)
      setStudentReportData(res.data)
      setShowStudentReportModal(true)
    } catch (err: any) {
      alert(err?.message || 'Gagal memuat rapor siswa')
    } finally {
      setLoadingStudentReport(false)
    }
  }

  async function handleTogglePublishClass(classroomId: number, currentStatus: string) {
    const isPublishing = currentStatus !== 'published'
    const confirmMsg = isPublishing
      ? 'Publikasikan buku nilai kelas ini? Nilai akhir akan disahkan dan dapat dilihat/dicetak oleh siswa dan orang tua/wali murid.'
      : 'Tarik publikasi buku nilai kelas ini? Nilai akhir akan dikembalikan ke status draf dan disembunyikan dari portal siswa & wali.'

    if (!window.confirm(confirmMsg)) return

    setPublishingClass(true)
    try {
      if (isPublishing) {
        await gradeApi.admin.publish(classroomId)
      } else {
        await gradeApi.admin.unpublish(classroomId)
      }
      await Promise.all([
        gradeApi.admin.detail(classroomId).then((res) => setClassDetail(res.data)),
        gradeApi.admin.overview().then((response) => setData(response.data)),
      ])
    } catch (err: any) {
      alert(err?.message || 'Gagal mengubah status publikasi')
    } finally {
      setPublishingClass(false)
    }
  }

  async function handlePublishAll() {
    if (!window.confirm('Publikasikan seluruh buku nilai kelas ke portal Siswa dan Orang Tua / Wali Murid?')) {
      return
    }
    setPublishingAll(true)
    try {
      const res = await gradeApi.admin.publishAll()
      alert(res.data?.message || 'Seluruh buku nilai kelas berhasil disahkan & dipublikasikan ke siswa dan wali murid!')
      loadAnalytics()
    } catch (err: any) {
      alert(err?.message || 'Gagal mempublikasikan seluruh nilai')
    } finally {
      setPublishingAll(false)
    }
  }

  const modalReportItems: StudentGradeSummary[] = useMemo(() => {
    if (!studentReportData?.items) return []
    return studentReportData.items.map((it) => ({
      id: it.id,
      title: it.title,
      subject: it.subject,
      published: it.published,
      final_grade:
        it.final_grade && it.final_grade.final_score !== null
          ? {
              assignment_average: it.final_grade.assignment_average,
              quiz_average: it.final_grade.quiz_average,
              adjustment: 0,
              final_score: it.final_grade.final_score,
              letter_grade: it.final_grade.letter_grade || '—',
              result_status: it.final_grade.result_status || 'passed',
            }
          : null,
    }))
  }, [studentReportData])

  function loadAnalytics() {
    setLoading(true)
    setError('')
    Promise.all([
      gradeApi.admin.overview().then((response) => setData(response.data)),
      gradeApi.template.get().then((res) => {
        if (res.data) setReportTemplate(res.data)
      }).catch((e) => console.warn('Report template load error:', e)),
    ])
      .catch((cause) =>
        setError(cause instanceof Error ? cause.message : 'Gagal memuat rekapitulasi capaian belajar.')
      )
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    loadAnalytics()
  }, [])

  function openClassModal(classroomId: number) {
    setActiveClassroomId(classroomId)
    setClassDetail(null)
    setLoadingDetail(true)
    setDetailError('')
    setStudentSearch('')

    gradeApi.admin
      .detail(classroomId)
      .then((res) => setClassDetail(res.data))
      .catch((err) =>
        setDetailError(err instanceof Error ? err.message : 'Gagal memuat buku nilai kelas.')
      )
      .finally(() => setLoadingDetail(false))
  }

  function closeClassModal() {
    setActiveClassroomId(null)
    setClassDetail(null)
  }

  // Unique class groups for dropdown
  const classGroupOptions = useMemo(() => {
    if (!data?.classes) return []
    const set = new Set<string>()
    data.classes.forEach((c) => {
      if (c.class_group?.name) set.add(c.class_group.name)
    })
    return Array.from(set).sort()
  }, [data])

  // Filtered classes
  const filteredClasses = useMemo(() => {
    if (!data?.classes) return []
    return data.classes.filter((item) => {
      // 1. Status Filter
      if (statusFilter === 'published' && item.grade_status !== 'published') return false
      if (statusFilter === 'draft' && item.grade_status === 'published') return false
      if (statusFilter === 'at_risk' && (item.summary?.at_risk || 0) === 0) return false

      // 2. Class Group Filter
      if (selectedClassGroup !== 'all' && item.class_group?.name !== selectedClassGroup) return false

      // 3. Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const subjectName = (item.subject?.name || item.title || '').toLowerCase()
        const teacherName = (item.teacher?.name || '').toLowerCase()
        const className = (item.class_group?.name || '').toLowerCase()
        if (!subjectName.includes(q) && !teacherName.includes(q) && !className.includes(q)) {
          return false
        }
      }

      return true
    })
  }, [data, statusFilter, selectedClassGroup, searchQuery])

  // Filtered students inside modal
  const filteredStudents = useMemo(() => {
    if (!classDetail?.students) return []
    if (!studentSearch.trim()) return classDetail.students
    const q = studentSearch.toLowerCase()
    return classDetail.students.filter(
      (s) =>
        s.student.name.toLowerCase().includes(q) ||
        s.student.username.toLowerCase().includes(q)
    )
  }, [classDetail, studentSearch])

  const publishedCount = useMemo(() => {
    return data?.classes.filter((c) => c.grade_status === 'published').length || 0
  }, [data])

  const draftCount = useMemo(() => {
    return data?.classes.filter((c) => c.grade_status !== 'published').length || 0
  }, [data])

  const atRiskClassesCount = useMemo(() => {
    return data?.classes.filter((c) => (c.summary?.at_risk || 0) > 0).length || 0
  }, [data])

  return (
    <AppShell title="Laporan & Capaian Belajar">
      {/* ─────────────────────────────────────────────────────────────
          NO-PRINT: INTERACTIVE DASHBOARD VIEW
      ───────────────────────────────────────────────────────────── */}
      <div className="no-print">
        {/* Header Eksekutif Terpadu & Proporsional */}
        <div className="mb-6 flex flex-col gap-4 border-b border-slate-200/80 pb-5 xl:flex-row xl:items-end xl:justify-between">
          <div className="min-w-0 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold tracking-wider uppercase text-blue-700 bg-blue-50/80 border border-blue-200/60 rounded-md px-2 py-0.5">
                {schoolName} • Evaluasi Akademik
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Data Sinkron
              </span>
            </div>
            <h1 className="mt-2 text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Laporan Nilai & Capaian Belajar
            </h1>
            <p className="mt-1 text-xs text-slate-500 leading-relaxed">
              Rekapitulasi ketercapaian kompetensi siswa, standar kelulusan KKM, dan status pengesahan publikasi buku nilai kelas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="secondary"
              size="sm"
              onClick={loadAnalytics}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition"
              title="Perbarui data capaian belajar terbaru"
            >
              <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              <span>Segarkan</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowConfigModal(true)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-2xs hover:bg-slate-50 transition"
              title="Sesuaikan Kop Surat, Pejabat Penandatangan, dan Format Blangko Rapor"
            >
              <Settings2 size={13} />
              <span>Format Rapor</span>
            </Button>
            <Button
              size="sm"
              onClick={handlePublishAll}
              disabled={publishingAll || loading}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 text-xs font-semibold shadow-xs transition"
              title="Publikasikan seluruh buku nilai kelas yang selesai ke portal siswa & wali murid"
            >
              <Send size={13} className={publishingAll ? 'animate-pulse' : ''} />
              <span>{publishingAll ? 'Mempublikasikan...' : 'Publikasikan Semua Nilai'}</span>
            </Button>
            <Button
              size="sm"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white px-3.5 text-xs font-semibold shadow-xs transition"
              title="Cetak lembar rekapitulasi nilai sekolah (A4)"
            >
              <Printer size={13} />
              <span>Cetak Rekap</span>
            </Button>
          </div>
        </div>

        {error && (
          <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700">
            {error}
          </div>
        )}

        {/* 4 Kartu KPI Eksekutif Proporsional */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {/* Card 1: Rata-rata Sekolah */}
          <Card className="p-4 sm:p-4.5 transition hover:border-blue-300 hover:shadow-xs border-slate-200/90">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold text-slate-700 truncate">
                Rata-rata Sekolah
              </span>
              <span className="whitespace-nowrap shrink-0 rounded-md border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[9px] font-semibold text-blue-700">
                Skor Mutu
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-blue-700 font-mono">
                {loading ? '…' : fmt(data?.summary.school_average)}
              </span>
              <span className="text-[11px] text-slate-400">/ 100</span>
            </div>
            <p className="mt-2 text-[11px] text-slate-500 border-t border-slate-100 pt-2">
              Dari <strong>{data?.summary.published_students ?? 0}</strong> nilai terpublikasi
            </p>
          </Card>

          {/* Card 2: Tingkat Kelulusan KKM */}
          <Card className="p-4 sm:p-4.5 transition hover:border-blue-200 hover:shadow-xs border-slate-200/90">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold text-slate-700 truncate">
                Ketuntasan KKM
              </span>
              <span className="whitespace-nowrap shrink-0 rounded-md border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[9px] font-semibold text-emerald-700">
                KKM 75
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 font-mono">
                {loading ? '…' : data?.summary.pass_rate == null ? '—' : `${fmt(data.summary.pass_rate)}%`}
              </span>
              <span className="text-[11px] text-slate-400">Tingkat Lulus</span>
            </div>
            <p className="mt-2 text-[11px] text-slate-500 border-t border-slate-100 pt-2">
              Ketuntasan standar KKM 75
            </p>
          </Card>

          {/* Card 3: Status Publikasi Buku Nilai */}
          <Card className="p-4 sm:p-4.5 transition hover:border-blue-200 hover:shadow-xs border-slate-200/90">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold text-slate-700 truncate">
                Buku Nilai Selesai
              </span>
              <span className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[9px] font-medium text-slate-600">
                {draftCount} Draf
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 font-mono">
                {loading ? '…' : `${publishedCount} / ${data?.summary.classrooms ?? 0}`}
              </span>
              <span className="text-[11px] text-slate-400">Kelas</span>
            </div>
            <p className="mt-2 text-[11px] text-slate-500 border-t border-slate-100 pt-2">
              Buku nilai disahkan admin
            </p>
          </Card>

          {/* Card 4: Siswa Perlu Remedial */}
          <Card className="p-4 sm:p-4.5 transition hover:border-blue-200 hover:shadow-xs border-slate-200/90">
            <div className="flex items-center justify-between gap-1.5">
              <span className="text-[11px] font-bold text-slate-700 truncate">
                Perlu Remedial
              </span>
              <span
                className={`whitespace-nowrap shrink-0 rounded-md border px-1.5 py-0.5 text-[9px] font-semibold ${
                  (data?.summary.at_risk || 0) > 0
                    ? 'border-amber-200 bg-amber-50 text-amber-700'
                    : 'border-emerald-200 bg-emerald-50 text-emerald-700'
                }`}
              >
                {(data?.summary.at_risk || 0) > 0 ? 'Perlu Bimbingan' : 'Kondusif'}
              </span>
            </div>
            <div className="mt-2.5 flex items-baseline gap-1.5">
              <span
                className={`text-2xl sm:text-3xl font-extrabold tracking-tight font-mono ${
                  (data?.summary.at_risk || 0) > 0 ? 'text-amber-700' : 'text-slate-900'
                }`}
              >
                {loading ? '…' : data?.summary.at_risk ?? 0}
              </span>
              <span className="text-[11px] text-slate-400">Kasus Siswa</span>
            </div>
            <p className="mt-2 text-[11px] text-slate-500 border-t border-slate-100 pt-2">
              Kasus nilai & tugas siswa
            </p>
          </Card>
        </div>

        {/* Filter Controls & Search Proporsional */}
        <div className="mt-5 flex flex-col gap-2.5 xl:flex-row xl:items-center xl:justify-between rounded-2xl border border-slate-200/80 bg-white p-2.5 sm:p-3 shadow-2xs">
          {/* Status Tabs (Selalu 1 Baris) */}
          <div className="flex items-center gap-1 overflow-x-auto shrink-0 pb-1 xl:pb-0">
            <button
              onClick={() => setStatusFilter('all')}
              className={`rounded-xl px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition ${
                statusFilter === 'all'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Semua ({data?.classes.length ?? 0})
            </button>
            <button
              onClick={() => setStatusFilter('published')}
              className={`rounded-xl px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition ${
                statusFilter === 'published'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Dipublikasikan ({publishedCount})
            </button>
            <button
              onClick={() => setStatusFilter('draft')}
              className={`rounded-xl px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition ${
                statusFilter === 'draft'
                  ? 'bg-slate-800 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Draf ({draftCount})
            </button>
            <button
              onClick={() => setStatusFilter('at_risk')}
              className={`rounded-xl px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition ${
                statusFilter === 'at_risk'
                  ? 'bg-amber-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              Remedial ({atRiskClassesCount})
            </button>
          </div>

          {/* Rombel Dropdown & Search */}
          <div className="flex items-center gap-2 w-full xl:w-auto">
            <select
              value={selectedClassGroup}
              onChange={(e) => setSelectedClassGroup(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 shadow-2xs outline-none focus:border-blue-500 shrink-0"
            >
              <option value="all">Semua Rombel</option>
              {classGroupOptions.map((cg) => (
                <option key={cg} value={cg}>
                  {cg}
                </option>
              ))}
            </select>

            <div className="relative flex-1 xl:w-48">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Cari mapel / guru..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white py-1 pl-8 pr-7 text-xs placeholder:text-slate-400 shadow-2xs outline-none focus:border-blue-500"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X size={13} />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Tabel Performa Kelas Kompak (Max-height internal scroll agar tidak meluber ke bawah) */}
        <Card className="mt-4 overflow-hidden p-0 border border-slate-200/80 shadow-2xs">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-slate-900">
                Daftar Capaian & Rekap Nilai Kelas
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Menampilkan {filteredClasses.length} dari total {data?.classes.length ?? 0} mata pelajaran kelas digital.
              </p>
            </div>
            <span className="text-[11px] font-semibold text-slate-500">
              Semester Ganjil 2024/2025
            </span>
          </div>

          <div className="max-h-[520px] overflow-y-auto">
            {filteredClasses.length > 0 ? (
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead className="sticky top-0 bg-slate-50/95 backdrop-blur-xs text-[11px] font-semibold text-slate-600 border-b border-slate-200 z-10">
                  <tr>
                    <th className="px-5 py-3">Mata Pelajaran & Pengampu</th>
                    <th className="px-4 py-3 whitespace-nowrap">Rombel</th>
                    <th className="px-4 py-3 whitespace-nowrap">Status Nilai</th>
                    <th className="px-4 py-3 text-center whitespace-nowrap">Rata-rata</th>
                    <th className="px-4 py-3 text-center whitespace-nowrap">Kelulusan KKM</th>
                    <th className="px-4 py-3 text-center whitespace-nowrap">Remedial</th>
                    <th className="px-5 py-3 text-right whitespace-nowrap">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredClasses.map((item) => {
                    const isPublished = item.grade_status === 'published'
                    const avg = item.summary?.class_average
                    const passRate = item.summary?.pass_rate
                    const atRisk = item.summary?.at_risk || 0

                    return (
                      <tr
                        key={item.id}
                        className="transition hover:bg-blue-50/30"
                      >
                        {/* Mata Pelajaran & Pengampu */}
                        <td className="px-5 py-3">
                          <p className="font-bold text-slate-900 text-xs">
                            {item.subject?.name || item.title}
                          </p>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            Pengampu: {item.teacher?.name || 'Belum ditentukan'}
                          </p>
                        </td>

                        {/* Rombel */}
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                            {item.class_group?.name || 'Umum'}
                          </span>
                        </td>

                        {/* Status Nilai */}
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-0.5 text-xs font-semibold ${
                              isPublished
                                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                                : 'border border-slate-200 bg-slate-100 text-slate-600'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                isPublished ? 'bg-emerald-500' : 'bg-slate-400'
                              }`}
                            />
                            {isPublished ? 'Dipublikasikan' : 'Draf Guru'}
                          </span>
                        </td>

                        {/* Rata-rata */}
                        <td className="px-4 py-3 text-center font-bold text-slate-800 text-xs font-mono">
                          {avg == null ? (
                            <span className="text-slate-400 font-normal">—</span>
                          ) : (
                            <span className="text-blue-700">{fmt(avg)}</span>
                          )}
                        </td>

                        {/* Kelulusan KKM */}
                        <td className="px-4 py-3 text-center">
                          {passRate == null ? (
                            <span className="text-slate-400 font-normal text-xs">—</span>
                          ) : (
                            <div>
                              <span
                                className={`font-bold text-xs ${
                                  passRate >= 75 ? 'text-emerald-700' : 'text-amber-700'
                                }`}
                              >
                                {fmt(passRate)}%
                              </span>
                              <div className="mt-1 h-1 w-14 mx-auto overflow-hidden rounded-full bg-slate-200">
                                <div
                                  className={`h-full ${
                                    passRate >= 75 ? 'bg-emerald-600' : 'bg-amber-500'
                                  }`}
                                  style={{ width: `${Math.min(100, Math.max(0, passRate))}%` }}
                                />
                              </div>
                            </div>
                          )}
                        </td>

                        {/* Remedial */}
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          {atRisk > 0 ? (
                            <span className="inline-block rounded-md border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-700 whitespace-nowrap">
                              {atRisk} siswa
                            </span>
                          ) : (
                            <span className="text-slate-400 text-xs font-medium">0</span>
                          )}
                        </td>

                        {/* Aksi */}
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openClassModal(item.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 shadow-2xs transition hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 active:scale-95"
                          >
                            <Eye size={13} className="text-blue-600" />
                            <span>Lihat Nilai</span>
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            ) : (
              <div className="py-16 text-center text-xs text-slate-500">
                Tidak ada data kelas yang cocok dengan kriteria filter.
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          MODAL: DETAIL BUKU NILAI & LEGGER SISWA
      ───────────────────────────────────────────────────────────── */}
      {activeClassroomId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs no-print">
          <div className="relative flex max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/70 p-5">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                    BUKU NILAI RESMI • {classDetail?.classroom.class_group?.name || 'Rombel'}
                  </span>
                  {classDetail?.settings.status === 'published' ? (
                    <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                      Dipublikasikan
                    </span>
                  ) : (
                    <span className="rounded bg-slate-200 px-2 py-0.5 text-[10px] font-semibold text-slate-700">
                      Draf Nilai
                    </span>
                  )}
                </div>
                <h3 className="mt-1 text-lg font-bold text-slate-900">
                  {classDetail?.classroom.subject?.name || classDetail?.classroom.title || 'Memuat...'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Guru Pengampu: {classDetail?.classroom.teacher?.name || '-'} • Semester{' '}
                  {classDetail?.classroom.semester?.name || 'Ganjil'}
                </p>
              </div>

              <div className="flex items-center gap-2">
                {classDetail && (
                  <>
                    {classDetail.settings.status === 'published' ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={publishingClass}
                        onClick={() => handleTogglePublishClass(classDetail.classroom.id, 'published')}
                        className="inline-flex items-center gap-1.5 rounded-xl text-xs font-semibold text-amber-700 hover:bg-amber-50 border-amber-200"
                        title="Tarik publikasi nilai dan kembalikan ke draf"
                      >
                        <Undo2 size={13} />
                        {publishingClass ? 'Memproses...' : 'Tarik Publikasi'}
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        disabled={publishingClass}
                        onClick={() => handleTogglePublishClass(classDetail.classroom.id, 'draft')}
                        className="inline-flex items-center gap-1.5 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-2xs"
                        title="Publikasikan buku nilai kelas ini ke siswa & orang tua"
                      >
                        <CheckCircle2 size={13} />
                        {publishingClass ? 'Memproses...' : 'Publikasikan Nilai'}
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={exportingExcel}
                      onClick={async () => {
                        setExportingExcel(true)
                        try {
                          await exportGradebookToExcel(classDetail)
                        } finally {
                          setExportingExcel(false)
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl text-xs font-semibold"
                    >
                      <Download size={13} />
                      {exportingExcel ? 'Mengunduh...' : 'Unduh Excel'}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setShowBatchReportsModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl text-xs font-semibold text-blue-700 bg-blue-50/80 hover:bg-blue-100/80 border border-blue-200"
                    >
                      <Printer size={13} />
                      Cetak Rapor 1 Rombel
                    </Button>
                  </>
                )}
                <button
                  onClick={closeClassModal}
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {loadingDetail ? (
                <div className="py-20 text-center">
                  <LoaderCircle size={28} className="mx-auto animate-spin text-blue-600" />
                  <p className="mt-3 text-xs text-slate-500">Memuat rincian buku nilai siswa...</p>
                </div>
              ) : detailError ? (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700">
                  {detailError}
                </div>
              ) : classDetail ? (
                <>
                  {/* Summary 4 Mini Cards */}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3">
                      <p className="text-[10px] font-bold uppercase text-slate-400">Rata-rata Kelas</p>
                      <p className="mt-1 text-lg font-bold text-blue-700">
                        {fmt(classDetail.summary.class_average)}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        {classDetail.summary.scored_students} dari {classDetail.summary.students} siswa dinilai
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3">
                      <p className="text-[10px] font-bold uppercase text-slate-400">Ketuntasan KKM</p>
                      <p className="mt-1 text-lg font-bold text-emerald-700">
                        {classDetail.summary.pass_rate == null ? '—' : `${fmt(classDetail.summary.pass_rate)}%`}
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        KKM: {classDetail.settings.passing_grade}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3">
                      <p className="text-[10px] font-bold uppercase text-slate-400">Bobot Penilaian</p>
                      <p className="mt-1 text-sm font-bold text-slate-800">
                        Tugas {classDetail.settings.assignment_weight}% • Kuis {classDetail.settings.quiz_weight}%
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        {classDetail.settings.missing_as_zero ? 'Kosong dihitung 0' : 'Kosong diabaikan'}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3">
                      <p className="text-[10px] font-bold uppercase text-slate-400">Perlu Remedial</p>
                      <p className="mt-1 text-lg font-bold text-amber-700">
                        {classDetail.summary.at_risk} Siswa
                      </p>
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        Capaian belum tuntas
                      </p>
                    </div>
                  </div>

                  {/* Student Search */}
                  <div className="flex items-center justify-between gap-3 pt-2">
                    <p className="text-xs font-bold text-slate-800">
                      Rincian Nilai Siswa ({filteredStudents.length})
                    </p>
                    <div className="relative w-56">
                      <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Cari siswa..."
                        value={studentSearch}
                        onChange={(e) => setStudentSearch(e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white py-1 pl-7 pr-2.5 text-xs outline-none focus:border-blue-500"
                      />
                    </div>
                  </div>

                  {/* Student Grade Table */}
                  <div className="rounded-xl border border-slate-200 overflow-hidden">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                        <tr>
                          <th className="px-3 py-2.5">No</th>
                          <th className="px-3 py-2.5">Siswa</th>
                          <th className="px-3 py-2.5 text-center">Tugas</th>
                          <th className="px-3 py-2.5 text-center">Kuis</th>
                          <th className="px-3 py-2.5 text-center">Materi</th>
                          <th className="px-3 py-2.5 text-center">Penyesuaian</th>
                          <th className="px-3 py-2.5 text-center">Nilai Akhir</th>
                          <th className="px-3 py-2.5 text-center">Predikat</th>
                          <th className="px-3 py-2.5 text-center whitespace-nowrap">Status</th>
                          <th className="px-3 py-2.5">Keterangan</th>
                          <th className="px-3 py-2.5 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredStudents.map((st, idx) => (
                          <tr key={st.student.id} className="hover:bg-slate-50/60">
                            <td className="px-3 py-2.5 text-slate-400 font-mono text-[11px]">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2.5">
                              <p className="font-semibold text-slate-900">{st.student.name}</p>
                              <p className="text-[10px] text-slate-400">NIS: {st.student.username}</p>
                            </td>
                            <td className="px-3 py-2.5 text-center font-medium">
                              {fmt(st.assignment_average)}
                            </td>
                            <td className="px-3 py-2.5 text-center font-medium">
                              {fmt(st.quiz_average)}
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <span className="text-[11px] font-medium text-slate-700">
                                {fmt(st.material_progress)}%
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              {st.adjustment > 0 ? `+${st.adjustment}` : st.adjustment}
                            </td>
                            <td className="px-3 py-2.5 text-center font-bold text-slate-900">
                              {fmt(st.final_score)}
                            </td>
                            <td className="px-3 py-2.5 text-center font-bold text-blue-700">
                              {st.letter_grade || '—'}
                            </td>
                            <td className="px-3 py-2.5 text-center whitespace-nowrap">
                              {st.final_score == null ? (
                                <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600 font-medium whitespace-nowrap">
                                  Belum Lengkap
                                </span>
                              ) : st.passed ? (
                                <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] text-emerald-800 font-bold whitespace-nowrap">
                                  Lulus
                                </span>
                              ) : (
                                <span className="rounded bg-red-100 px-2 py-0.5 text-[10px] text-red-800 font-bold whitespace-nowrap">
                                  Belum Lulus
                                </span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-[11px]">
                              {st.risk_flags.length > 0 ? (
                                <span className="text-amber-700 font-medium">
                                  {st.risk_flags.join(', ').replaceAll('_', ' ')}
                                </span>
                              ) : (
                                <span className="text-emerald-600">Tuntas</span>
                              )}
                            </td>
                            <td className="px-3 py-2.5 text-center whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleOpenStudentReport(st.student.id)}
                                disabled={loadingStudentReport}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 shadow-2xs hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700 transition active:scale-95"
                                title="Lihat & Cetak Rapor Resmi Siswa"
                              >
                                <Printer size={12} className="text-blue-600" />
                                <span>Rapor</span>
                              </button>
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
            <div className="flex items-center justify-end border-t border-slate-100 bg-slate-50/50 p-4">
              <Button variant="secondary" size="sm" onClick={closeClassModal}>
                Tutup
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          PRINT-ONLY: DOKUMEN RESMI REKAPITULASI CAPAIAN BELAJAR (A4)
      ───────────────────────────────────────────────────────────── */}
      <div className="hidden print:block text-slate-900 bg-white p-6 font-sans">
        {/* Kop Surat Resmi */}
        <div className="border-b-2 border-slate-900 pb-3 text-center">
          <p className="text-[12px] font-semibold tracking-widest uppercase text-slate-600">
            PEMERINTAH PROVINSI DAERAH KHUSUS IBUKOTA JAKARTA • DINAS PENDIDIKAN
          </p>
          <h1 className="text-xl font-bold tracking-tight text-[#0D1B36] uppercase mt-0.5">
            {schoolName}
          </h1>
          <p className="text-[10px] text-slate-500 mt-0.5 leading-tight">
            Jl. Raya Pendidikan No. 45, Jakarta • Telp: (021) 7890123 • Email: info@pratama.sch.id • Website: pratama.sch.id
          </p>
        </div>

        {/* Judul Dokumen */}
        <div className="my-4 text-center">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-900 underline underline-offset-4">
            REKAPITULASI CAPAIAN EVALUASI & BUKU NILAI KELAS
          </h2>
          <p className="text-[10px] text-slate-500 mt-1">
            Tahun Ajaran 2024/2025 • Semester Ganjil • Dicetak pada:{' '}
            {new Date().toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </p>
        </div>

        {/* Ringkasan Eksekutif Mutu Sekolah (3 Kotak Cetak) */}
        <div className="mb-4 grid grid-cols-4 gap-2 text-center text-xs">
          <div className="border border-slate-300 p-2 rounded">
            <p className="text-[9px] uppercase font-bold text-slate-500">Rata-rata Sekolah</p>
            <p className="text-sm font-bold text-slate-900">{fmt(data?.summary.school_average)}</p>
          </div>
          <div className="border border-slate-300 p-2 rounded">
            <p className="text-[9px] uppercase font-bold text-slate-500">Tingkat Ketuntasan</p>
            <p className="text-sm font-bold text-slate-900">{fmt(data?.summary.pass_rate)}%</p>
          </div>
          <div className="border border-slate-300 p-2 rounded">
            <p className="text-[9px] uppercase font-bold text-slate-500">Nilai Dipublikasikan</p>
            <p className="text-sm font-bold text-slate-900">
              {publishedCount} dari {data?.summary.classrooms ?? 0} Kelas
            </p>
          </div>
          <div className="border border-slate-300 p-2 rounded">
            <p className="text-[9px] uppercase font-bold text-slate-500">Siswa Perlu Remedial</p>
            <p className="text-sm font-bold text-slate-900">{data?.summary.at_risk ?? 0} Siswa</p>
          </div>
        </div>

        {/* Tabel Rekapitulasi Cetak Formal */}
        <table className="w-full text-left text-[10px] border border-slate-300 border-collapse">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-bold uppercase">
              <th className="border-r border-slate-300 p-1.5 text-center w-8">No</th>
              <th className="border-r border-slate-300 p-1.5">Mata Pelajaran</th>
              <th className="border-r border-slate-300 p-1.5">Rombel</th>
              <th className="border-r border-slate-300 p-1.5">Guru Pengampu</th>
              <th className="border-r border-slate-300 p-1.5 text-center">Status</th>
              <th className="border-r border-slate-300 p-1.5 text-center">Rata-rata</th>
              <th className="border-r border-slate-300 p-1.5 text-center">Ketuntasan</th>
              <th className="p-1.5 text-center">Remedial</th>
            </tr>
          </thead>
          <tbody>
            {data?.classes.map((c, i) => (
              <tr key={c.id} className="border-b border-slate-200">
                <td className="border-r border-slate-300 p-1 text-center font-mono">{i + 1}</td>
                <td className="border-r border-slate-300 p-1 font-semibold">
                  {c.subject?.name || c.title}
                </td>
                <td className="border-r border-slate-300 p-1">{c.class_group?.name || '-'}</td>
                <td className="border-r border-slate-300 p-1">{c.teacher?.name || '-'}</td>
                <td className="border-r border-slate-300 p-1 text-center">
                  {c.grade_status === 'published' ? 'Dipublikasikan' : 'Draf'}
                </td>
                <td className="border-r border-slate-300 p-1 text-center font-bold">
                  {fmt(c.summary?.class_average)}
                </td>
                <td className="border-r border-slate-300 p-1 text-center">
                  {fmt(c.summary?.pass_rate)}%
                </td>
                <td className="p-1 text-center font-semibold">
                  {c.summary?.at_risk || 0}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Kolom Tanda Tangan Resmi Institusi */}
        <div className="mt-8 grid grid-cols-2 text-center text-[10px] break-inside-avoid">
          <div>
            <p>Mengetahui,</p>
            <p className="font-bold">Wakil Kepala Sekolah Bidang Kurikulum</p>
            <div className="h-16" />
            <p className="font-bold underline">
              {reportTemplate?.curriculum_director_name || 'Dra. Hj. Siti Nurhaliza, M.Pd.'}
            </p>
            <p className="text-slate-500">
              {reportTemplate?.curriculum_director_nip
                ? `NIP. ${reportTemplate.curriculum_director_nip}`
                : 'NIP. 19780512 200312 2 004'}
            </p>
          </div>
          <div>
            <p>
              {reportTemplate?.report_city || 'Jakarta'},{' '}
              {reportTemplate?.report_date
                ? new Date(reportTemplate.report_date).toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })
                : new Date().toLocaleDateString('id-ID', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
            </p>
            <p className="font-bold">Kepala Sekolah</p>
            <div className="h-16" />
            <p className="font-bold underline">
              {reportTemplate?.principal_name || 'Dr. H. Ahmad Pratama, M.Pd.'}
            </p>
            <p className="text-slate-500">
              {reportTemplate?.principal_nip
                ? `NIP. ${reportTemplate.principal_nip}`
                : 'NIP. 19710315 199802 1 002'}
            </p>
          </div>
        </div>
      </div>

      {/* Modal Format & Konfigurasi Blangko Rapor */}
      <ReportCardConfigModal
        isOpen={showConfigModal}
        onClose={() => setShowConfigModal(false)}
        onSaved={loadAnalytics}
      />

      {/* Modal Cetak Rapor Kolektif 1 Rombel Sekaligus */}
      {showBatchReportsModal && classDetail && (
        <BatchStudentReportsModal
          isOpen={showBatchReportsModal}
          onClose={() => setShowBatchReportsModal(false)}
          classroomId={classDetail.classroom.id}
          classroomName={classDetail.classroom.title}
          studentList={classDetail.students}
          templateConfig={reportTemplate || undefined}
        />
      )}

      {/* Modal Cetak Rapor Resmi Siswa Individual */}
      {studentReportData && (
        <StudentReportCardModal
          isOpen={showStudentReportModal}
          onClose={() => setShowStudentReportModal(false)}
          items={modalReportItems}
          studentName={studentReportData.student.name}
          studentNis={studentReportData.student.nis || studentReportData.student.username}
          studentNisn={studentReportData.student.nisn}
          classGroupName={studentReportData.student.class_group_name}
          homeroomTeacherName={studentReportData.student.homeroom_teacher}
          schoolName={schoolName}
          templateConfig={reportTemplate || undefined}
        />
      )}
    </AppShell>
  )
}
