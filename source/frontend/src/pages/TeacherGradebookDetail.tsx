import { useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Download,
  Printer,
  RefreshCw,
  Search,
  Send,
  SlidersHorizontal,
  UserRound,
  X,
  XCircle,
} from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import { Badge, Button, Card, Progress } from '@/components/ui'
import { gradeApi, type Gradebook, type GradeStudent } from '@/features/grades/api'
import { exportGradebookToExcel } from '@/features/grades/gradebookExport'

const fmt = (n: number | null | undefined) => (n == null ? '—' : n.toFixed(1))

export default function TeacherGradebookDetail() {
  const { classroomId } = useParams()
  const id = Number(classroomId)

  const [data, setData] = useState<Gradebook | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [exporting, setExporting] = useState(false)

  // Weight settings state (Only 1 modal button)
  const [aw, setAw] = useState(60)
  const [qw, setQw] = useState(40)
  const [passing, setPassing] = useState(75)
  const [missing, setMissing] = useState(false)
  const [isWeightModalOpen, setIsWeightModalOpen] = useState(false)

  // Search and filter state
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'passed' | 'risk'>('all')

  // Adjustment modal state (Tombol Adjust Nilai)
  const [activeAdjustStudent, setActiveAdjustStudent] = useState<GradeStudent | null>(null)
  const [adjustPoints, setAdjustPoints] = useState(0)
  const [adjustNote, setAdjustNote] = useState('')
  const [adjustBusy, setAdjustBusy] = useState(false)

  const load = () => {
    setLoading(true)
    gradeApi.teacher
      .get(id)
      .then(r => {
        setData(r.data)
        setAw(r.data.settings.assignment_weight)
        setQw(r.data.settings.quiz_weight)
        setPassing(r.data.settings.passing_grade)
        setMissing(r.data.settings.missing_as_zero)
      })
      .catch(e => setError(e instanceof Error ? e.message : 'Gagal memuat gradebook'))
      .finally(() => setLoading(false))
  }

  useEffect(load, [id])

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault()
    if (aw + qw !== 100) return
    setBusy(true)
    setError('')
    try {
      await gradeApi.teacher.settings(id, {
        assignment_weight: aw,
        quiz_weight: qw,
        passing_grade: passing,
        missing_as_zero: missing,
      })
      setIsWeightModalOpen(false)
      load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan pengaturan bobot')
    } finally {
      setBusy(false)
    }
  }

  const publish = async () => {
    setBusy(true)
    try {
      const r = await gradeApi.teacher.publish(id)
      setData(r.data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal publish nilai')
    } finally {
      setBusy(false)
    }
  }

  const unpublish = async () => {
    setBusy(true)
    try {
      const r = await gradeApi.teacher.unpublish(id)
      setData(r.data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal membatalkan publish')
    } finally {
      setBusy(false)
    }
  }

  // Open adjustment modal for a student
  const openAdjustmentModal = (student: GradeStudent) => {
    setActiveAdjustStudent(student)
    setAdjustPoints(student.adjustment)
    setAdjustNote(student.adjustment_note || '')
  }

  // Save student adjustment
  const handleSaveAdjustment = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activeAdjustStudent) return
    setAdjustBusy(true)
    try {
      await gradeApi.teacher.adjustment(id, activeAdjustStudent.student.id, {
        points: adjustPoints,
        note: adjustNote,
      })
      setActiveAdjustStudent(null)
      load()
    } catch (cause) {
      alert(cause instanceof Error ? cause.message : 'Gagal menyimpan penyesuaian nilai.')
    } finally {
      setAdjustBusy(false)
    }
  }

  // Calculations
  const passedStudentsCount = useMemo(() => {
    if (!data) return 0
    return data.students.filter(s => s.passed).length
  }, [data])

  // Filtered students
  const filteredStudents = useMemo(() => {
    if (!data) return []
    return data.students.filter(student => {
      // Status filter
      if (statusFilter === 'passed' && !student.passed) return false
      if (statusFilter === 'risk' && student.risk_flags.length === 0 && student.passed) return false

      // Search filter
      if (search.trim()) {
        const q = search.toLowerCase()
        const name = student.student.name.toLowerCase()
        const username = student.student.username.toLowerCase()
        if (!name.includes(q) && !username.includes(q)) return false
      }

      return true
    })
  }, [data, statusFilter, search])

  if (loading && !data) {
    return (
      <AppShell title="Gradebook">
        <Card className="h-56 animate-pulse" />
      </AppShell>
    )
  }

  if (!data) {
    return (
      <AppShell title="Gradebook">
        <Card className="p-6 text-red-600">{error || 'Gradebook tidak ditemukan.'}</Card>
      </AppShell>
    )
  }

  const isPublished = data.settings.status === 'published'

  return (
    <AppShell title={data.classroom.subject?.name || 'Gradebook'}>
      {/* Breadcrumb Navigation Ramping */}
      <div className="mb-2">
        <Link
          to="/grades"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition"
        >
          <ArrowLeft size={13} />
          <span>Penilaian</span>
          <span className="text-slate-300">/</span>
          <span className="text-slate-700">{data.classroom.subject?.name}</span>
        </Link>
      </div>

      {/* Header Halaman Utama (Seragam Standar: text-xl sm:text-2xl font-bold tracking-tight) */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
              {data.classroom.subject?.name}
            </h2>
            <Badge
              tone={isPublished ? 'green' : 'slate'}
              className="px-1.5 py-0 text-[10px] font-semibold"
            >
              {isPublished ? 'Dipublikasikan' : 'Draft Nilai'}
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Kelas {data.classroom.class_group?.name} • Semester {data.classroom.semester?.name} • {data.summary.students} siswa terdaftar
          </p>
        </div>

        {/* Action Buttons: Tepat 2 Tombol Utama, Pas 1 Baris Sejajar */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Tombol Atur Bobot & KKM */}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setIsWeightModalOpen(true)}
            className="h-8 gap-1.5 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <SlidersHorizontal size={13} className="text-blue-600" />
            <span>Atur Bobot & KKM</span>
          </Button>

          {/* Tombol Publikasi / Tarik Publikasi */}
          {isPublished ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={unpublish}
              disabled={busy}
              className="h-8 gap-1.5 px-3 text-xs font-semibold text-red-600 hover:bg-red-50 hover:border-red-300"
            >
              <XCircle size={13} />
              <span>Tarik Publikasi</span>
            </Button>
          ) : (
            <Button
              size="sm"
              onClick={publish}
              disabled={busy}
              className="h-8 gap-1.5 px-3 text-xs font-semibold shadow-xs"
            >
              <Send size={13} />
              <span>Publikasikan Nilai</span>
            </Button>
          )}
        </div>
      </div>

      {error && (
        <Card className="mb-4 border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </Card>
      )}

      {/* 4 Kartu Statistik Ringkasan Atas */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatCard
          icon={<Award size={16} />}
          value={fmt(data.summary.class_average)}
          label="Rata-rata Kelas"
          note={`Standar KKM: ${passing}`}
        />
        <StatCard
          icon={<CheckCircle2 size={16} />}
          value={data.summary.pass_rate == null ? '—' : `${fmt(data.summary.pass_rate)}%`}
          label="Tingkat Kelulusan"
          note={`${passedStudentsCount} dari ${data.summary.students} siswa lulus`}
        />
        <StatCard
          icon={<AlertTriangle size={16} />}
          value={String(data.summary.at_risk)}
          label="Perlu Perhatian"
          note="Siswa butuh bimbingan"
          alertTone={data.summary.at_risk > 0}
        />
        <StatCard
          icon={<SlidersHorizontal size={16} />}
          value={`T ${aw}% • Q ${qw}%`}
          label="Bobot Penilaian"
          note={`KKM: ${passing} • Kosong: ${missing ? '0' : 'Abaikan'}`}
        />
      </div>

      {/* Toolbar Pencarian, Filter Siswa & Aksi Ekspor Rapi 1 Baris */}
      <div className="mt-5 mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/70 pb-3">
        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              statusFilter === 'all'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Semua Siswa</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                statusFilter === 'all' ? 'bg-slate-800 text-slate-200' : 'bg-slate-200 text-slate-600'
              }`}
            >
              {data.students.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('passed')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              statusFilter === 'passed'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Lulus</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                statusFilter === 'passed' ? 'bg-slate-800 text-slate-200' : 'bg-slate-200 text-slate-600'
              }`}
            >
              {passedStudentsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('risk')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              statusFilter === 'risk'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Perlu Perhatian</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                statusFilter === 'risk' ? 'bg-slate-800 text-slate-200' : 'bg-slate-200 text-slate-600'
              }`}
            >
              {data.summary.at_risk}
            </span>
          </button>
        </div>

        {/* Right Tools: Search + Unduh Excel + Cetak + Refresh */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          {/* Quick Search */}
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Cari nama / NIS..."
              className="h-8.5 w-36 sm:w-48 rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-700 outline-hidden focus:border-blue-500 transition"
            />
          </div>

          {/* Unduh Excel */}
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              setExporting(true)
              try {
                await exportGradebookToExcel(data)
              } finally {
                setExporting(false)
              }
            }}
            disabled={exporting}
            className="h-8.5 gap-1.5 px-2.5 text-xs font-semibold"
            title="Unduh rekap nilai ke format Excel (.xlsx)"
          >
            <Download size={13} />
            <span className="hidden sm:inline">Excel</span>
          </Button>

          {/* Cetak Rekap */}
          <Button
            variant="secondary"
            size="sm"
            onClick={() => window.print()}
            className="h-8.5 gap-1.5 px-2.5 text-xs font-semibold"
            title="Cetak lembar rekap nilai"
          >
            <Printer size={13} />
            <span className="hidden sm:inline">Cetak</span>
          </Button>

          {/* Refresh */}
          <Button
            variant="secondary"
            size="sm"
            onClick={load}
            className="h-8.5 px-2 text-xs font-semibold"
            title="Muat ulang data nilai"
          >
            <RefreshCw size={13} />
          </Button>
        </div>
      </div>

      {/* Tabel Nilai Siswa Lebar Penuh (100% Full-Width) */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
        <div className="w-full overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-slate-400">
              <tr className="whitespace-nowrap">
                <th className="py-2.5 pl-3.5 pr-2">Siswa</th>
                <th className="px-3 py-2.5 text-center">Tugas</th>
                <th className="px-3 py-2.5 text-center">Kuis</th>
                <th className="px-3 py-2.5">Materi</th>
                <th className="px-3 py-2.5 text-center">Adjust Nilai</th>
                <th className="px-3 py-2.5 text-center">Nilai Akhir</th>
                <th className="px-3 py-2.5 text-center">Status</th>
                <th className="py-2.5 pl-2 pr-3.5">Risiko</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length > 0 ? (
                filteredStudents.map(row => {
                  const hasRisk = row.risk_flags.length > 0

                  return (
                    <tr
                      key={row.student.id}
                      className="transition-colors hover:bg-slate-50/60"
                    >
                      {/* Siswa */}
                      <td className="py-2 pl-3.5 pr-2">
                        <div className="flex items-center gap-2">
                          <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500 font-semibold text-[11px]">
                            <UserRound size={13} />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate text-xs">{row.student.name}</p>
                            <p className="text-[10px] text-slate-400 truncate">{row.student.username}</p>
                          </div>
                        </div>
                      </td>

                      {/* Tugas */}
                      <td className="px-3 py-2 text-center font-mono font-semibold text-slate-700 whitespace-nowrap">
                        {fmt(row.assignment_average)}
                      </td>

                      {/* Quiz */}
                      <td className="px-3 py-2 text-center font-mono font-semibold text-slate-700 whitespace-nowrap">
                        {fmt(row.quiz_average)}
                      </td>

                      {/* Progress Materi */}
                      <td className="px-3 py-2 whitespace-nowrap">
                        <div className="w-20 sm:w-24">
                          <div className="mb-0.5 flex justify-between text-[9px] text-slate-400">
                            <span>Materi</span>
                            <span className="font-mono font-medium">{fmt(row.material_progress)}%</span>
                          </div>
                          <Progress value={row.material_progress} />
                        </div>
                      </td>

                      {/* Tombol Adjust Nilai (Jelas & Prominen) */}
                      <td className="px-3 py-2 text-center whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openAdjustmentModal(row)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition shadow-2xs ${
                            row.adjustment !== 0
                              ? 'border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-blue-400 hover:bg-blue-50 hover:text-blue-700'
                          }`}
                          title="Klik untuk atur penyesuaian (adjust) nilai siswa"
                        >
                          <SlidersHorizontal size={11} className={row.adjustment !== 0 ? 'text-blue-600' : 'text-slate-400'} />
                          <span>
                            {row.adjustment !== 0
                              ? row.adjustment > 0
                                ? `+${row.adjustment.toFixed(1)}`
                                : row.adjustment.toFixed(1)
                              : 'Adjust'}
                          </span>
                        </button>
                      </td>

                      {/* Nilai Akhir & Predikat */}
                      <td className="px-3 py-2 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <span className="font-mono text-sm font-bold text-slate-900">
                            {fmt(row.final_score)}
                          </span>
                          {row.letter_grade && (
                            <span className="grid h-4.5 w-4.5 place-items-center rounded bg-slate-900 text-[9px] font-bold text-white shadow-2xs">
                              {row.letter_grade}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-3 py-2 text-center whitespace-nowrap">
                        {row.final_score == null ? (
                          <Badge tone="slate" className="px-1.5 py-0 text-[9px] font-semibold">
                            Belum Lengkap
                          </Badge>
                        ) : row.passed ? (
                          <Badge tone="green" className="inline-flex items-center gap-1 px-1.5 py-0 text-[9px] font-semibold">
                            <CheckCircle2 size={10} />
                            <span>Lulus</span>
                          </Badge>
                        ) : (
                          <Badge tone="red" className="px-1.5 py-0 text-[9px] font-semibold">
                            Remedial
                          </Badge>
                        )}
                      </td>

                      {/* Catatan / Risiko */}
                      <td className="py-2 pl-2 pr-3.5">
                        {hasRisk ? (
                          <div className="flex flex-wrap gap-1">
                            {row.risk_flags.map(x => (
                              <span
                                key={x}
                                className="inline-flex items-center gap-0.5 rounded-md bg-amber-50 px-1.5 py-0.5 text-[9px] font-semibold text-amber-700"
                              >
                                <AlertTriangle size={10} className="text-amber-500 shrink-0" />
                                <span>{x.replaceAll('_', ' ')}</span>
                              </span>
                            ))}
                          </div>
                        ) : (
                          <span className="text-[10px] font-medium text-emerald-600">Aman</span>
                        )}
                      </td>
                    </tr>
                  )
                })
              ) : (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-slate-500">
                    Tidak ada siswa yang sesuai dengan filter pencarian.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Pengaturan Bobot & KKM Penilaian */}
      {isWeightModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-xl bg-blue-50 text-blue-600">
                  <SlidersHorizontal size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Pengaturan Bobot & KKM</h3>
                  <p className="text-[11px] text-slate-400">Sesuaikan persentase bobot penilaian kelas</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsWeightModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={saveSettings} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Bobot Tugas (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={aw}
                    onChange={e => setAw(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Bobot Kuis (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    required
                    value={qw}
                    onChange={e => setQw(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Total Bobot Indicator */}
              <div
                className={`flex items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold ${
                  aw + qw === 100
                    ? 'border border-emerald-200 bg-emerald-50 text-emerald-700'
                    : 'border border-red-200 bg-red-50 text-red-700'
                }`}
              >
                <span>Total Bobot:</span>
                <span className="font-mono">{aw + qw}% (Harus 100%)</span>
              </div>

              {/* KKM / Nilai Lulus */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  KKM / Nilai Kelulusan Minimum
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={passing}
                  onChange={e => setPassing(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              {/* Checkbox Missing as Zero */}
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-100 bg-slate-50/70 p-3">
                <input
                  type="checkbox"
                  checked={missing}
                  onChange={e => setMissing(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <span className="block text-xs font-semibold text-slate-800">
                    Nilai kosong = 0 setelah batas waktu terlewati
                  </span>
                  <span className="mt-0.5 block text-[10px] leading-4 text-slate-500">
                    Jika tidak dicentang, tugas/kuis yang belum dikumpulkan tidak dihitung dalam rata-rata sementara.
                  </span>
                </div>
              </label>

              {/* Peringatan Status Nilai */}
              <p className="text-[10px] leading-4 text-slate-400">
                * Perubahan pengaturan bobot akan memperbarui nilai akhir seluruh siswa secara otomatis dan mengembalikan status nilai menjadi draft.
              </p>

              {/* Footer Actions */}
              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setIsWeightModalOpen(false)}
                  disabled={busy}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={busy || aw + qw !== 100}
                  className="font-semibold"
                >
                  {busy ? 'Menyimpan...' : 'Simpan Pengaturan'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Penyesuaian Nilai Siswa (Adjust) */}
      {activeAdjustStudent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900">Adjust / Penyesuaian Nilai</h3>
                <p className="text-[11px] text-slate-500">{activeAdjustStudent.student.name} ({activeAdjustStudent.student.username})</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveAdjustStudent(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveAdjustment} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Poin Penyesuaian (-20 s/d +20)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={-20}
                  max={20}
                  required
                  value={adjustPoints}
                  onChange={e => setAdjustPoints(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 font-mono text-xs font-bold text-slate-800 focus:border-blue-500 focus:outline-hidden"
                  placeholder="Contoh: +2 atau -1"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Catatan / Alasan Penyesuaian (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={adjustNote}
                  onChange={e => setAdjustNote(e.target.value)}
                  placeholder="Misal: Keaktifan kelas, tugas perbaikan modul, remedial..."
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setActiveAdjustStudent(null)}
                  disabled={adjustBusy}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={adjustBusy}
                  className="font-semibold"
                >
                  {adjustBusy ? 'Menyimpan...' : 'Simpan Adjust'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  )
}

function StatCard({
  icon,
  value,
  label,
  note,
  alertTone,
}: {
  icon: React.ReactNode
  value: string
  label: string
  note: string
  alertTone?: boolean
}) {
  return (
    <Card className="flex items-center gap-2.5 p-3 shadow-2xs">
      <div
        className={`grid h-8.5 w-8.5 shrink-0 place-items-center rounded-xl shadow-2xs ${
          alertTone
            ? 'bg-amber-50 text-amber-600'
            : 'bg-blue-50 text-blue-600'
        }`}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-mono text-lg font-bold leading-none tracking-tight text-slate-900">
          {value}
        </p>
        <p className="mt-0.5 truncate text-xs font-semibold text-slate-700">{label}</p>
        <p className="mt-0.5 truncate text-[10px] text-slate-400">{note}</p>
      </div>
    </Card>
  )
}
