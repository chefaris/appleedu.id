import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Award,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileText,
  GraduationCap,
  HeartHandshake,
  Lock,
  LogOut,
  MessageCircle,
  Phone,
  Printer,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react'
import { Link } from 'react-router'
import { Badge, Button, Card, Progress } from '@/components/ui'
import StudentReportCardModal from '@/features/grades/StudentReportCardModal'
import type { StudentGradeSummary } from '@/features/grades/api'
import {
  parentApi,
  type ParentOverviewData,
  type ParentScheduleItem,
} from '@/features/parent/api'

const DAYS = ['', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']

export default function ParentPortal() {
  const [token, setToken] = useState<string | null>(() => sessionStorage.getItem('parent_portal_token'))
  const [identifier, setIdentifier] = useState('')
  const [birthDate, setBirthDate] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [verifyError, setVerifyError] = useState<string | null>(null)

  const [data, setData] = useState<ParentOverviewData | null>(null)
  const [loading, setLoading] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  const [activeTab, setActiveTab] = useState<'presensi' | 'rapor' | 'tugas' | 'kuis' | 'jadwal'>('presensi')
  const [showReportModal, setShowReportModal] = useState(false)

  // Load overview data if token exists
  const fetchOverview = async (authToken: string) => {
    setLoading(true)
    setLoadError(null)
    try {
      const res = await parentApi.overview(authToken)
      setData(res)
    } catch (err: any) {
      console.error('Failed to load parent overview:', err)
      setLoadError(err?.message || 'Gagal memuat data pantauan siswa.')
      // If token expired or invalid, clear token
      if (err?.message?.includes('403') || err?.message?.includes('401')) {
        handleLogout()
      }
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (token) {
      void fetchOverview(token)
    }
  }, [token])

  // Handle Parent Verification
  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!identifier.trim() || !birthDate.trim()) {
      setVerifyError('Mohon isi NISN / NIS dan Tanggal Lahir siswa.')
      return
    }

    setVerifying(true)
    setVerifyError(null)
    try {
      const res = await parentApi.verify(identifier.trim(), birthDate.trim())
      sessionStorage.setItem('parent_portal_token', res.token)
      setToken(res.token)
    } catch (err: any) {
      console.error('Verification failed:', err)
      setVerifyError(err?.message || 'Data siswa tidak ditemukan atau tanggal lahir tidak cocok.')
    } finally {
      setVerifying(false)
    }
  }

  // Handle Logout / Ganti Siswa
  const handleLogout = () => {
    sessionStorage.removeItem('parent_portal_token')
    setToken(null)
    setData(null)
    setVerifyError(null)
  }

  // Group schedules by day
  const schedulesByDay = useMemo(() => {
    if (!data?.schedules) return new Map<number, ParentScheduleItem[]>()
    const map = new Map<number, ParentScheduleItem[]>()
    for (let i = 1; i <= 6; i++) map.set(i, [])
    for (const item of data.schedules) {
      const arr = map.get(item.day_of_week) || []
      arr.push(item)
      map.set(item.day_of_week, arr)
    }
    return map
  }, [data?.schedules])

  // Homeroom teacher WhatsApp URL
  const teacherWhatsAppUrl = useMemo(() => {
    const raw = data?.student?.class_group?.homeroom_teacher?.phone
    if (!raw) return null
    let clean = raw.replace(/\D/g, '')
    if (clean.startsWith('0')) clean = '62' + clean.slice(1)
    const text = encodeURIComponent(
      `Halo Bapak/Ibu ${data?.student?.class_group?.homeroom_teacher?.name}, saya orang tua dari ${data?.student?.name} (${data?.student?.class_group?.name}) ingin menanyakan perihal perkembangan belajar anak kami.`
    )
    return `https://wa.me/${clean}?text=${text}`
  }, [data?.student])

  // Mapped report card items for StudentReportCardModal
  const reportCardItems: StudentGradeSummary[] = useMemo(() => {
    if (!data?.report_card?.items) return []
    return data.report_card.items.map((item) => ({
      id: item.classroom_id,
      title: item.subject_name,
      subject: {
        id: item.classroom_id,
        code: item.subject_code,
        name: item.subject_name,
      },
      published: true,
      published_at: item.published_at,
      final_grade:
        item.final_score !== null
          ? {
              assignment_average: null,
              quiz_average: null,
              adjustment: 0,
              final_score: item.final_score,
              letter_grade: item.letter_grade || '—',
              result_status: item.result_status || 'passed',
            }
          : null,
    }))
  }, [data?.report_card?.items])

  // 1. Verification Login Screen
  if (!token) {
    return (
      <div className="min-h-screen bg-linear-to-b from-blue-900 via-slate-900 to-slate-950 px-4 py-12 flex flex-col items-center justify-center">
        <div className="w-full max-w-md">
          {/* Brand & Badge */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-400/30 bg-blue-500/10 px-4 py-1.5 text-xs font-semibold text-blue-200 backdrop-blur-md mb-4">
              <HeartHandshake size={15} className="text-blue-400" />
              Portal Kemitraan Sekolah & Orang Tua
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
              Portal Pantauan Orang Tua
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-slate-300">
              Akses cepat dan transparan untuk memantau kehadiran harian, tugas, nilai ujian, serta jadwal belajar putra-putri Anda.
            </p>
          </div>

          {/* Form Card */}
          <Card className="p-6 sm:p-8 bg-white/95 backdrop-blur-md shadow-2xl border-white/20 rounded-2xl">
            <form onSubmit={handleVerify} className="space-y-4">
              {verifyError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700 flex items-start gap-2.5">
                  <AlertCircle size={16} className="shrink-0 mt-0.5" />
                  <span>{verifyError}</span>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  NISN atau NIS Siswa <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <User size={16} className="absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="text"
                    required
                    placeholder="Contoh: 0062601001 atau 2026101"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm font-medium text-slate-900 placeholder-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-hidden"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Tanggal Lahir Siswa <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Calendar size={16} className="absolute left-3.5 top-3 text-slate-400" />
                  <input
                    type="date"
                    required
                    value={birthDate}
                    onChange={(e) => setBirthDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-10 pr-3 text-sm font-medium text-slate-900 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 focus:outline-hidden"
                  />
                </div>
              </div>

              <Button
                type="submit"
                disabled={verifying}
                className="w-full mt-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 rounded-xl shadow-md gap-2"
              >
                <Search size={16} />
                {verifying ? 'Memverifikasi Data Siswa...' : 'Buka Pantauan Belajar Siswa'}
              </Button>
            </form>

            {/* Quick Demo Helper */}
            <div className="mt-6 rounded-xl border border-blue-100 bg-blue-50/60 p-3.5 text-xs text-slate-600">
              <p className="font-bold text-blue-900 mb-1 flex items-center gap-1.5">
                💡 Coba Akses Akun Demo Siswa:
              </p>
              <div className="space-y-1 text-slate-700">
                <p>
                  • <strong>NISN:</strong> <code className="bg-white px-1.5 py-0.5 rounded border border-blue-200 text-blue-700">0062601001</code>
                </p>
                <p>
                  • <strong>Tanggal Lahir:</strong> <code className="bg-white px-1.5 py-0.5 rounded border border-blue-200 text-blue-700">2008-05-15</code> (15 Mei 2008)
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIdentifier('0062601001')
                  setBirthDate('2008-05-15')
                }}
                className="mt-2 text-xs font-semibold text-blue-600 hover:text-blue-800 underline block"
              >
                Gunakan Data Demo Ini Otomatis
              </button>
            </div>

            <div className="mt-6 text-center border-t border-slate-100 pt-4">
              <Link to="/login" className="text-xs font-semibold text-slate-500 hover:text-slate-800">
                &larr; Kembali ke Halaman Login Utama
              </Link>
            </div>
          </Card>
        </div>
      </div>
    )
  }

  // 2. Overview Loading State
  if (loading) {
    return (
      <div className="min-h-screen bg-[#F6F8FB] grid place-items-center p-6">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-3 border-slate-200 border-t-blue-600" />
          <p className="mt-4 text-sm font-semibold text-slate-600">Memuat data pantauan perkembangan siswa...</p>
        </div>
      </div>
    )
  }

  // 3. Error State
  if (loadError || !data) {
    return (
      <div className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-4">
        <Card className="max-w-md p-6 text-center">
          <AlertCircle size={32} className="mx-auto text-red-600 mb-3" />
          <h3 className="text-lg font-bold text-slate-900">Gagal Memuat Data</h3>
          <p className="mt-2 text-xs text-slate-600">{loadError || 'Data tidak tersedia.'}</p>
          <div className="mt-6 flex justify-center gap-3">
            <Button variant="secondary" onClick={() => fetchOverview(token!)}>
              Coba Lagi
            </Button>
            <Button variant="secondary" onClick={handleLogout}>
              Ganti Siswa
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  const { student, attendance, assignments, quizzes, school } = data

  return (
    <div className="min-h-screen bg-[#F6F8FB] text-slate-900 pb-16 print:p-0 print:bg-white print:pb-0">
      {/* ======================================================== */}
      {/* 1. INTERACTIVE SCREEN UI (STRICTLY HIDDEN ON PRINT)      */}
      {/* ======================================================== */}
      <div className="no-print">
        {/* Top Header Bar */}
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 py-3.5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600 text-white font-bold text-sm shadow-md">
                <HeartHandshake size={20} />
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                  {school.name} • Portal Wali Murid
                </p>
                <h2 className="text-base font-bold text-slate-900 tracking-tight">
                  Pantauan Belajar: <span className="text-blue-700">{student.name}</span>
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => window.print()}
                className="text-xs gap-1.5"
              >
                <Printer size={14} />
                <span className="hidden sm:inline">Cetak Pantauan</span>
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleLogout}
                className="text-xs text-red-600 hover:bg-red-50 gap-1.5"
              >
                <LogOut size={14} />
                <span className="hidden sm:inline">Keluar</span>
              </Button>
            </div>
          </div>
        </header>

        {/* Main Container */}
        <main className="mx-auto max-w-6xl px-4 sm:px-6 pt-4 space-y-4">
          {/* Student Profile Banner */}
          <div className="relative overflow-hidden rounded-[22px] bg-[#0D1B36] p-5 sm:p-6 text-white shadow-[0_20px_50px_rgba(13,27,54,0.16)] border border-slate-800 dashboard-grid">
            <div className="absolute right-0 top-0 h-full w-[45%] bg-gradient-to-l from-blue-600/20 to-transparent pointer-events-none" />
            <div className="relative flex flex-col md:flex-row md:items-center justify-between gap-5">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/20 px-3 py-1 text-xs font-bold text-blue-200 border border-blue-400/30">
                    Rombel: {student.class_group?.name || 'Siswa'}
                  </span>
                  <span className="text-xs font-semibold text-slate-300">
                    {student.class_group?.academic_year || 'Tahun Ajaran 2025/2026'}
                  </span>
                </div>
                <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  {student.name}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                  <span className="whitespace-nowrap">
                    <span className="text-slate-400">NISN:</span>{' '}
                    <strong className="font-mono font-bold text-white tracking-wide">{student.nisn || '-'}</strong>
                  </span>
                  <span className="text-slate-600">•</span>
                  <span className="whitespace-nowrap">
                    <span className="text-slate-400">NIS:</span>{' '}
                    <strong className="font-mono font-bold text-white tracking-wide">{student.nis || '-'}</strong>
                  </span>
                  <span className="text-slate-600">•</span>
                  <span className="whitespace-nowrap">
                    <span className="text-slate-400">Lahir:</span>{' '}
                    <strong className="font-semibold text-white">{student.birth_date || '-'}</strong>
                  </span>
                </div>
                {student.parent_name && (
                  <div className="mt-3 inline-flex items-center gap-2 rounded-xl bg-white/[0.08] px-3 py-1.5 text-xs text-blue-100 border border-white/10">
                    <User size={13} className="text-blue-300" />
                    <span>
                      Nama Orang Tua / Wali: <strong className="text-white font-bold">{student.parent_name}</strong>
                    </span>
                  </div>
                )}
              </div>

              {/* Homeroom Teacher Contact Card */}
              {student.class_group?.homeroom_teacher && (
                <div className="rounded-2xl border border-white/15 bg-white/[0.08] p-4 md:max-w-xs shrink-0 backdrop-blur-sm">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[10px] font-bold uppercase tracking-wider text-blue-300">Wali Kelas</p>
                    <span className="h-2 w-2 rounded-full bg-emerald-400" title="Aktif" />
                  </div>
                  <p className="mt-1 text-sm font-bold text-white">
                    {student.class_group.homeroom_teacher.name}
                  </p>
                  {student.class_group.homeroom_teacher.phone && (
                    <p className="text-xs text-slate-200 mt-0.5 flex items-center gap-1.5 font-mono">
                      <Phone size={12} className="text-blue-300" />
                      {student.class_group.homeroom_teacher.phone}
                    </p>
                  )}
                  {teacherWhatsAppUrl && (
                    <a
                      href={teacherWhatsAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-3 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500 transition-all shadow-sm w-full justify-center active:scale-[0.98]"
                    >
                      <MessageCircle size={15} />
                      WhatsApp Wali Kelas
                      <ExternalLink size={12} />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Quick Highlights Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Card className="p-3.5 border-slate-200">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Kehadiran Total</p>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {attendance.rate_percent}%
                </span>
                <Badge tone={attendance.rate_percent >= 90 ? 'green' : 'amber'}>
                  {attendance.rate_percent >= 90 ? 'Sangat Rajin' : 'Perlu Perhatian'}
                </Badge>
              </div>
              <Progress value={attendance.rate_percent} className="mt-2.5 h-1.5" />
              <p className="mt-1.5 text-[11px] text-slate-500">
                {attendance.present} Hadir dari {attendance.total_sessions} sesi
              </p>
            </Card>

            <Card className="p-3.5 border-slate-200">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Tugas Terkumpul</p>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {assignments.total_submitted}
                </span>
                <Badge tone="blue">Diserahkan</Badge>
              </div>
              <p className="mt-3.5 text-[11px] text-slate-500">Tugas & proyek dikerjakan tepat waktu</p>
            </Card>

            <Card className="p-3.5 border-slate-200">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Rata-rata Ujian CBT</p>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {quizzes.average_score}
                </span>
                <Award size={18} className="text-amber-500" />
              </div>
              <p className="mt-3.5 text-[11px] text-slate-500">
                Dari {quizzes.total_completed} kuis & asesmen resmi
              </p>
            </Card>

            <Card className="p-3.5 border-slate-200">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Jam Belajar Mingguan</p>
              <div className="mt-1.5 flex items-baseline justify-between">
                <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  {data.schedules.length}
                </span>
                <Clock size={18} className="text-blue-500" />
              </div>
              <p className="mt-3.5 text-[11px] text-slate-500">Jadwal tatap muka Senin s/d Sabtu</p>
            </Card>
          </div>

          {/* Navigation Tabs */}
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2 overflow-x-auto">
            {[
              ['presensi', 'Presensi & Kehadiran', ShieldCheck],
              ['rapor', 'Rapor Hasil Belajar', GraduationCap],
              ['tugas', 'Tugas & Catatan Guru', FileText],
              ['kuis', 'Ujian & Kuis CBT', Award],
              ['jadwal', 'Jadwal Pelajaran Mingguan', Calendar],
            ].map(([id, label, Icon]: any) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-xl transition-all ${
                  activeTab === id
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon size={15} />
                {label}
              </button>
            ))}
          </div>

          {/* TAB 1: PRESENSI */}
          {activeTab === 'presensi' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left Column: Ringkasan Rekapitulasi (5 cols) */}
              <div className="lg:col-span-5">
                <Card className="p-4 border-slate-200">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <ShieldCheck size={15} className="text-blue-600" />
                      Rekapitulasi Kehadiran
                    </h3>
                    <span className="text-[11px] text-slate-500 font-medium">Total {attendance.total_sessions} Sesi</span>
                  </div>

                  {/* Status Badges Grid */}
                  <div className="grid grid-cols-2 gap-2 mt-3">
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-100">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-emerald-500" />
                        <span className="text-xs font-semibold text-emerald-950">Hadir</span>
                      </div>
                      <span className="text-base font-extrabold text-emerald-700">{attendance.present}</span>
                    </div>

                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-blue-50/70 border border-blue-100">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-blue-500" />
                        <span className="text-xs font-semibold text-blue-950">Terlambat</span>
                      </div>
                      <span className="text-base font-extrabold text-blue-700">{attendance.late}</span>
                    </div>

                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-amber-50/70 border border-amber-100">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-amber-500" />
                        <span className="text-xs font-semibold text-amber-950">Sakit</span>
                      </div>
                      <span className="text-base font-extrabold text-amber-700">{attendance.sick}</span>
                    </div>

                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-purple-50/70 border border-purple-100">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-purple-500" />
                        <span className="text-xs font-semibold text-purple-950">Izin</span>
                      </div>
                      <span className="text-base font-extrabold text-purple-700">{attendance.excused}</span>
                    </div>

                    <div className="col-span-2 flex items-center justify-between p-2.5 rounded-xl bg-red-50/80 border border-red-100">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full bg-red-500" />
                        <span className="text-xs font-semibold text-red-950">Alpa / Tanpa Ket.</span>
                      </div>
                      <span className="text-base font-extrabold text-red-700">{attendance.unexcused}</span>
                    </div>
                  </div>

                  {attendance.unexcused > 0 ? (
                    <div className="mt-3 p-2.5 rounded-xl bg-amber-50/80 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
                      <AlertCircle size={14} className="shrink-0 text-amber-600 mt-0.5" />
                      <span>
                        Tercatat <strong>{attendance.unexcused} sesi alpa</strong>. Mohon konfirmasi dengan wali kelas jika terdapat kekeliruan.
                      </span>
                    </div>
                  ) : (
                    <div className="mt-3 p-2.5 rounded-xl bg-emerald-50/80 border border-emerald-200 text-[11px] text-emerald-900 flex items-center gap-2">
                      <CheckCircle2 size={14} className="shrink-0 text-emerald-600" />
                      <span>Tingkat kedisiplinan baik, tidak ada catatan alpa.</span>
                    </div>
                  )}
                </Card>
              </div>

              {/* Right Column: Sesi Presensi Terbaru (7 cols) */}
              <div className="lg:col-span-7">
                <Card className="overflow-hidden p-0 border-slate-200">
                  <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/80 flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                      Riwayat Presensi Terbaru
                    </h3>
                    <span className="text-[11px] text-slate-500 font-medium">
                      {attendance.recent.length} Sesi Terakhir
                    </span>
                  </div>

                  <div className="divide-y divide-slate-100 max-h-[300px] overflow-y-auto">
                    {attendance.recent.length === 0 ? (
                      <div className="p-8 text-center text-xs text-slate-400">Belum ada data riwayat presensi.</div>
                    ) : (
                      attendance.recent.map((rec) => {
                        const isPresent = rec.status === 'present'
                        const isWarning = rec.status === 'sick' || rec.status === 'excused'
                        return (
                          <div key={rec.id} className="px-4 py-2.5 flex items-center justify-between hover:bg-slate-50/70 transition">
                            <div className="flex items-center gap-3 min-w-0">
                              <span
                                className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                                  isPresent ? 'bg-emerald-500' : isWarning ? 'bg-amber-500' : 'bg-red-500'
                                }`}
                              />
                              <div className="truncate">
                                <p className="text-xs font-bold text-slate-800 truncate">{rec.subject}</p>
                                <p className="text-[11px] text-slate-400">{rec.recorded_at || '-'}</p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 ml-3 inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                                isPresent
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200/60'
                                  : isWarning
                                  ? 'bg-amber-50 text-amber-700 border-amber-200/60'
                                  : 'bg-red-50 text-red-700 border-red-200/60'
                              }`}
                            >
                              {rec.status_label}
                            </span>
                          </div>
                        )
                      })
                    )}
                  </div>
                </Card>
              </div>
            </div>
          )}

          {/* TAB 2: RAPOR HASIL BELAJAR (GATED BY SCHOOL ADMIN APPROVAL) */}
          {activeTab === 'rapor' && (
            <div className="space-y-4">
              {!data.report_card?.is_published ? (
                /* Menunggu Persetujuan Admin Sekolah */
                <Card className="p-8 text-center border-amber-200 bg-amber-50/40">
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 shadow-xs">
                    <Lock size={32} />
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-100/70 px-3 py-1 text-xs font-bold text-amber-900">
                    <Clock size={13} className="text-amber-700" />
                    Menunggu Persetujuan Admin Sekolah
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-slate-900">
                    Rapor Semester Belum Dipublikasikan
                  </h3>
                  <p className="mx-auto mt-2 max-w-lg text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Nilai evaluasi belajar semester ini sedang dalam tahap finalisasi dan menunggu verifikasi serta persetujuan resmi (approval) publikasi dari Administrator / Pimpinan Sekolah.
                  </p>
                  <p className="mx-auto mt-2 max-w-lg text-xs text-slate-500">
                    Setelah admin sekolah menyetujui, lembar Rapor Resmi dan fitur unduh dokumen PDF akan otomatis terbuka dan dapat diakses langsung dari portal ini.
                  </p>
                  <div className="mt-6 flex justify-center">
                    <Button variant="secondary" disabled className="gap-2 text-xs opacity-60 cursor-not-allowed">
                      <Lock size={13} /> Cetak Rapor (Menunggu Persetujuan Admin)
                    </Button>
                  </div>
                </Card>
              ) : (
                /* Rapor Telah Disetujui & Dipublikasikan */
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl bg-[#0D1B36] p-5 text-white shadow-sm border border-slate-800">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300 border border-emerald-400/30">
                          Resmi & Disetujui Sekolah
                        </span>
                        <span className="text-xs text-blue-200">
                          {student.class_group?.academic_year || 'Tahun Ajaran 2024/2025'} • Semester Ganjil
                        </span>
                      </div>
                      <h3 className="mt-1 text-xl font-bold text-white">
                        Laporan Hasil Belajar (Rapor Siswa)
                      </h3>
                      <p className="text-xs text-blue-100 mt-0.5">
                        Rata-rata Nilai: <strong className="text-white font-mono text-sm">{data.report_card.average_score ?? '—'}</strong> / 100 • Total {data.report_card.published_subjects} Mata Pelajaran
                      </p>
                    </div>

                    <Button
                      onClick={() => setShowReportModal(true)}
                      className="inline-flex items-center gap-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-xs shadow-md shrink-0 py-2.5 px-4"
                    >
                      <Printer size={15} />
                      Cetak / Unduh Rapor Resmi (PDF)
                    </Button>
                  </div>

                  {/* Summary Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Card className="p-4 border-slate-200">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Rata-rata Nilai Rapor</p>
                      <p className="text-2xl font-bold text-blue-700 mt-1 font-mono">
                        {data.report_card.average_score ?? '—'}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">Skala 100 kumulatif</p>
                    </Card>

                    <Card className="p-4 border-slate-200">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Mata Pelajaran Tuntas</p>
                      <p className="text-2xl font-bold text-emerald-700 mt-1">
                        {data.report_card.items.filter((i) => i.result_status === 'passed').length} / {data.report_card.items.length}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">Memenuhi kriteria KKM</p>
                    </Card>

                    <Card className="p-4 border-slate-200">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Status Kelulusan</p>
                      <p className="text-2xl font-bold text-slate-900 mt-1">
                        {data.report_card.items.every((i) => i.result_status === 'passed') ? 'Tuntas Penuh' : 'Ada Remedial'}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1">Evaluasi hasil belajar</p>
                    </Card>
                  </div>

                  {/* Nilai Mata Pelajaran Table */}
                  <Card className="overflow-hidden p-0 border-slate-200">
                    <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
                        Rincian Capaian Nilai per Mata Pelajaran
                      </h4>
                      <span className="text-[11px] text-slate-500 font-medium">Standar KKM Sekolah</span>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-200">
                          <tr>
                            <th className="px-4 py-2.5 w-10 text-center">No</th>
                            <th className="px-4 py-2.5">Mata Pelajaran</th>
                            <th className="px-4 py-2.5">Guru Pengampu</th>
                            <th className="px-4 py-2.5 text-center w-16">KKM</th>
                            <th className="px-4 py-2.5 text-center w-24">Nilai Akhir</th>
                            <th className="px-4 py-2.5 text-center w-20">Predikat</th>
                            <th className="px-4 py-2.5 text-center w-24">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {data.report_card.items.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="py-8 text-center text-slate-400">
                                Belum ada mata pelajaran terpublikasi.
                              </td>
                            </tr>
                          ) : (
                            data.report_card.items.map((item, idx) => (
                              <tr key={item.classroom_id} className="hover:bg-slate-50/60">
                                <td className="px-4 py-2.5 text-center text-slate-400 font-mono text-[11px]">
                                  {idx + 1}
                                </td>
                                <td className="px-4 py-2.5">
                                  <p className="font-bold text-slate-900">{item.subject_name}</p>
                                  <p className="text-[10px] text-slate-400 font-mono">{item.subject_code}</p>
                                </td>
                                <td className="px-4 py-2.5 text-slate-600">
                                  {item.teacher_name}
                                </td>
                                <td className="px-4 py-2.5 text-center font-mono text-slate-700">
                                  {item.passing_grade}
                                </td>
                                <td className="px-4 py-2.5 text-center font-bold font-mono text-slate-900 text-sm">
                                  {item.final_score !== null ? item.final_score.toFixed(1) : '—'}
                                </td>
                                <td className="px-4 py-2.5 text-center font-bold text-blue-700">
                                  {item.letter_grade || '—'}
                                </td>
                                <td className="px-4 py-2.5 text-center">
                                  {item.result_status === 'passed' ? (
                                    <Badge tone="green">Tuntas</Badge>
                                  ) : (
                                    <Badge tone="red">Remedial</Badge>
                                  )}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </Card>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: TUGAS */}
          {activeTab === 'tugas' && (
            <Card className="overflow-hidden p-0 border-slate-200">
              <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800">Daftar Pengumpulan Tugas & Catatan Evaluasi Guru</h3>
                <span className="text-xs text-slate-500 font-medium">Nilai Transparan</span>
              </div>
              <div className="divide-y divide-slate-100">
                {assignments.recent.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">Belum ada tugas yang dikumpulkan.</div>
                ) : (
                  assignments.recent.map((sub) => (
                    <div key={sub.id} className="p-4 hover:bg-slate-50 transition">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-semibold text-blue-600">{sub.subject}</p>
                          <h4 className="text-sm font-bold text-slate-900 mt-0.5">{sub.assignment_title}</h4>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            Diserahkan: {sub.submitted_at || '-'}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          {sub.score !== null ? (
                            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-center">
                              <span className="text-[10px] font-bold text-emerald-700 uppercase block">Nilai</span>
                              <span className="text-lg font-extrabold text-emerald-900">{sub.score}</span>
                            </div>
                          ) : (
                            <Badge tone="slate">Menunggu Penilaian</Badge>
                          )}
                        </div>
                      </div>
                      {sub.teacher_feedback && (
                        <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-xs text-slate-600 italic">
                          &ldquo;{sub.teacher_feedback}&rdquo; — Catatan Guru Pengampu
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </Card>
          )}

          {/* TAB 3: KUIS CBT */}
          {activeTab === 'kuis' && (
            <Card className="overflow-hidden p-0 border-slate-200">
              <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-800">Hasil Ujian & Kuis CBT Berbasis Komputer</h3>
                <span className="text-xs text-slate-500 font-medium">Asesmen Terstandar</span>
              </div>
              <div className="divide-y divide-slate-100">
                {quizzes.recent.length === 0 ? (
                  <div className="p-8 text-center text-xs text-slate-400">Belum ada riwayat ujian CBT.</div>
                ) : (
                  quizzes.recent.map((q) => (
                    <div key={q.id} className="p-4 flex items-center justify-between hover:bg-slate-50 transition">
                      <div>
                        <p className="text-[11px] font-semibold text-blue-600">{q.subject}</p>
                        <h4 className="text-sm font-bold text-slate-900 mt-0.5">{q.quiz_title}</h4>
                        <p className="text-[11px] text-slate-400 mt-0.5">Selesai: {q.completed_at || '-'}</p>
                        {q.violations_count > 0 ? (
                          <span className="mt-1 inline-flex items-center gap-1 rounded bg-red-100 px-1.5 py-0.5 text-[10px] font-bold text-red-700">
                            Terdeteksi {q.violations_count}x beralih tab saat ujian
                          </span>
                        ) : (
                          <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-600">
                            <CheckCircle2 size={11} /> Integritas Tertib (Anti-Curang Lulus)
                          </span>
                        )}
                      </div>
                      <div className="rounded-xl border border-blue-200 bg-blue-50 px-3.5 py-2 text-center shrink-0">
                        <span className="text-[10px] font-bold text-blue-700 uppercase block">Skor</span>
                        <span className="text-xl font-extrabold text-blue-950">{q.score ?? 0}</span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </Card>
          )}

          {/* TAB 4: JADWAL PELAJARAN */}
          {activeTab === 'jadwal' && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((dayNum) => {
                const dayList = schedulesByDay.get(dayNum) || []
                return (
                  <Card key={dayNum} className="p-4 border-slate-200">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2 mb-3">
                      <h4 className="text-sm font-bold text-slate-900">{DAYS[dayNum]}</h4>
                      <span className="text-xs font-semibold text-slate-400">{dayList.length} Mapel</span>
                    </div>
                    {dayList.length === 0 ? (
                      <p className="text-xs text-slate-400 italic py-2 text-center">Tidak ada jam belajar</p>
                    ) : (
                      <div className="space-y-2.5">
                        {dayList.map((item) => (
                          <div key={item.id} className="rounded-xl border border-slate-100 bg-slate-50/70 p-2.5 text-xs">
                            <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 mb-1">
                              <span className="text-blue-700 font-bold">
                                {item.start_time} - {item.end_time}
                              </span>
                              {item.room && <span className="text-slate-400">{item.room}</span>}
                            </div>
                            <p className="font-bold text-slate-800">{item.subject}</p>
                            <p className="text-[11px] text-slate-500 mt-0.5">{item.teacher}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </Card>
                )
              })}
            </div>
          )}
        </main>
      </div>

      {/* ======================================================== */}
      {/* 2. PRINT-ONLY DOCUMENT: 1-PAGE APPLEEDU OFFICIAL REPORT  */}
      {/* ======================================================== */}
      <div className="only-print bg-white text-slate-900 font-sans p-1">
        {/* Kop / Banner Header Resmi AppleEdu */}
        <div className="rounded-2xl bg-[#0D1B36] p-4 text-white shadow-xs flex items-center justify-between mb-3 border border-slate-800">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-blue-600 text-white font-bold flex items-center justify-center text-sm shadow-sm shrink-0">
              <HeartHandshake size={22} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-blue-500/30 px-2 py-0.5 text-[10px] font-bold text-blue-200 border border-blue-400/30">
                  appleEdu Academic
                </span>
                <span className="text-[10px] text-slate-300">
                  Tahun Ajaran {student.class_group?.academic_year || '2025/2026'}
                </span>
              </div>
              <h1 className="text-lg font-black uppercase tracking-tight text-white mt-1 leading-tight">
                {school.name}
              </h1>
              <p className="text-[11px] text-slate-300 mt-0.5">
                Laporan Ringkasan Pantauan Perkembangan & Presensi Siswa
              </p>
            </div>
          </div>
          <div className="text-right">
            <div className="rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 backdrop-blur-xs">
              <span className="text-[9px] font-bold uppercase tracking-wider text-blue-200 block">Status Dokumen</span>
              <span className="text-xs font-bold text-emerald-300">Resmi & Terverifikasi</span>
            </div>
            <p className="text-[9px] text-slate-400 mt-1 font-mono">
              Ref: EDU-{student.nis || student.id}-{new Date().getFullYear()}
            </p>
          </div>
        </div>

        {/* Profil & Identitas Siswa */}
        <div className="rounded-2xl border border-blue-200 bg-gradient-to-r from-blue-50/70 via-white to-slate-50/70 p-3 mb-3 shadow-xs">
          <div className="flex items-center justify-between pb-2 border-b border-blue-200/80">
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-black text-slate-950 tracking-tight leading-none">
                {student.name}
              </h2>
              <span className="rounded-lg bg-blue-600 px-2.5 py-0.5 text-xs font-bold text-white shadow-xs">
                Rombel: {student.class_group?.name || '-'}
              </span>
              <span className="rounded-lg bg-emerald-100 border border-emerald-300 px-2 py-0.5 text-xs font-bold text-emerald-900">
                Siswa Aktif
              </span>
            </div>
            <div className="text-right flex items-center gap-1.5">
              <span className="text-[11px] font-semibold text-slate-500">Tahun Ajaran:</span>
              <span className="text-xs font-bold text-blue-900 bg-blue-100/80 border border-blue-200 px-2 py-0.5 rounded-md">
                {student.class_group?.academic_year || '2025/2026'}
              </span>
            </div>
          </div>

          {/* 4-Box Clean Metadata Grid: Full Width, Non-Wrapping */}
          <div className="grid grid-cols-4 gap-2.5 mt-2.5 text-xs">
            <div className="rounded-xl border border-blue-100 bg-white/95 px-3 py-2 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">NISN / NIS</span>
              <span className="font-mono font-bold text-slate-900 text-xs mt-0.5 block whitespace-nowrap">
                {student.nisn || '-'} / {student.nis || '-'}
              </span>
            </div>

            <div className="rounded-xl border border-blue-100 bg-white/95 px-3 py-2 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Tanggal Lahir</span>
              <span className="font-bold text-slate-900 text-xs mt-0.5 block whitespace-nowrap">
                {student.birth_date || '-'}
              </span>
            </div>

            <div className="rounded-xl border border-blue-100 bg-white/95 px-3 py-2 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Orang Tua / Wali</span>
              <span className="font-bold text-slate-900 text-xs mt-0.5 block whitespace-nowrap overflow-hidden text-ellipsis" title={student.parent_name || 'Wali Murid'}>
                {student.parent_name || 'Wali Murid'}
              </span>
            </div>

            <div className="rounded-xl border border-blue-100 bg-white/95 px-3 py-2 shadow-2xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 block">Wali Kelas</span>
              <span className="font-black text-slate-900 text-xs mt-0.5 block whitespace-nowrap overflow-hidden text-ellipsis" title={student.class_group?.homeroom_teacher?.name || '-'}>
                {student.class_group?.homeroom_teacher?.name || '-'}
              </span>
            </div>
          </div>
        </div>

        {/* 4 Kartu Indikator Utama (AppleEdu Palette) */}
        <div className="grid grid-cols-4 gap-2.5 mb-3">
          <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-2.5 text-center">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 block">Tingkat Kehadiran</span>
            <span className="text-2xl font-black text-emerald-950 block my-0.5">{attendance.rate_percent}%</span>
            <span className="text-[11px] font-semibold text-emerald-700">{attendance.present} dari {attendance.total_sessions} Sesi</span>
          </div>

          <div className="rounded-xl border border-blue-300 bg-blue-50/70 p-2.5 text-center">
            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-800 block">Tugas Terkumpul</span>
            <span className="text-2xl font-black text-blue-950 block my-0.5">{assignments.total_submitted} Tugas</span>
            <span className="text-[11px] font-semibold text-blue-700">Tuntas Diserahkan</span>
          </div>

          <div className="rounded-xl border border-amber-300 bg-amber-50/70 p-2.5 text-center">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 block">Rata-rata Ujian CBT</span>
            <span className="text-2xl font-black text-amber-950 block my-0.5">{quizzes.average_score}</span>
            <span className="text-[11px] font-semibold text-amber-700">Dari {quizzes.total_completed} Asesmen</span>
          </div>

          <div className="rounded-xl border border-indigo-300 bg-indigo-50/70 p-2.5 text-center">
            <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-800 block">Beban Belajar</span>
            <span className="text-2xl font-black text-indigo-950 block my-0.5">{data.schedules.length} Mapel</span>
            <span className="text-[11px] font-semibold text-indigo-700">Jadwal Mingguan</span>
          </div>
        </div>

        {/* Rekapitulasi Presensi & Kedisiplinan Berwarna */}
        <div className="rounded-2xl border border-slate-200 bg-white p-3 mb-3 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5 mb-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-800 flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-blue-600" />
              Rekapitulasi Presensi & Kedisiplinan Siswa
            </h3>
            <span className="text-[11px] text-slate-500 font-medium">Total: {attendance.total_sessions} Sesi Pembelajaran</span>
          </div>
          <div className="grid grid-cols-5 gap-2 text-center">
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 py-1.5">
              <span className="text-[10px] font-bold text-emerald-800 uppercase block">Hadir</span>
              <strong className="text-base font-black text-emerald-950">{attendance.present}</strong>
            </div>
            <div className="rounded-xl border border-blue-300 bg-blue-50 py-1.5">
              <span className="text-[10px] font-bold text-blue-800 uppercase block">Terlambat</span>
              <strong className="text-base font-black text-blue-950">{attendance.late}</strong>
            </div>
            <div className="rounded-xl border border-amber-300 bg-amber-50 py-1.5">
              <span className="text-[10px] font-bold text-amber-800 uppercase block">Sakit</span>
              <strong className="text-base font-black text-amber-950">{attendance.sick}</strong>
            </div>
            <div className="rounded-xl border border-purple-300 bg-purple-50 py-1.5">
              <span className="text-[10px] font-bold text-purple-800 uppercase block">Izin</span>
              <strong className="text-base font-black text-purple-950">{attendance.excused}</strong>
            </div>
            <div className="rounded-xl border border-red-300 bg-red-50 py-1.5">
              <span className="text-[10px] font-bold text-red-800 uppercase block">Alpa</span>
              <strong className="text-base font-black text-red-950">{attendance.unexcused}</strong>
            </div>
          </div>
        </div>

        {/* Evaluasi Akademik Terbaru: 2 Kolom (Tugas & Ujian CBT) */}
        <div className="grid grid-cols-2 gap-3 mb-3">
          {/* Tabel Tugas Terkini */}
          <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-xs">
            <div className="bg-blue-50/80 px-3 py-1.5 border-b border-blue-100 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-blue-900">Tugas Terkini</span>
              <span className="text-[10px] text-blue-700 font-semibold">Nilai & Evaluasi</span>
            </div>
            <div className="p-2 space-y-1.5">
              {assignments.recent.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-3 italic">Belum ada data tugas.</p>
              ) : (
                assignments.recent.slice(0, 3).map((item) => (
                  <div key={item.id} className="flex items-center justify-between border-b border-slate-100 pb-1.5 text-xs">
                    <div className="truncate pr-2">
                      <p className="font-bold text-slate-900 truncate">{item.assignment_title}</p>
                      <p className="text-[11px] text-slate-500 truncate">{item.subject}</p>
                    </div>
                    <span className="shrink-0 font-bold px-2 py-0.5 rounded-md text-xs bg-emerald-50 text-emerald-800 border border-emerald-200">
                      {item.score !== null ? `Nilai: ${item.score}` : 'Menunggu'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Tabel CBT Terkini */}
          <div className="rounded-2xl border border-slate-200 overflow-hidden bg-white shadow-xs">
            <div className="bg-indigo-50/80 px-3 py-1.5 border-b border-indigo-100 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-900">Ujian & Kuis CBT</span>
              <span className="text-[10px] text-indigo-700 font-semibold">Asesmen Terstandar</span>
            </div>
            <div className="p-2 space-y-1.5">
              {quizzes.recent.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-3 italic">Belum ada data ujian CBT.</p>
              ) : (
                quizzes.recent.slice(0, 3).map((item) => (
                  <div key={item.id} className="flex items-center justify-between border-b border-slate-100 pb-1.5 text-xs">
                    <div className="truncate pr-2">
                      <p className="font-bold text-slate-900 truncate">{item.quiz_title}</p>
                      <p className="text-[11px] text-slate-500 truncate">{item.subject}</p>
                    </div>
                    <span className="shrink-0 font-extrabold px-2 py-0.5 rounded-md text-xs bg-blue-50 text-blue-900 border border-blue-200">
                      Skor: {item.score ?? 0}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Catatan Pembinaan & Evaluasi Orang Tua */}
        <div className="rounded-2xl border border-blue-200 bg-blue-50/50 p-3 text-xs text-slate-700 mb-3">
          <strong className="text-blue-950 block font-bold mb-1 uppercase tracking-wide text-xs">
            Catatan Pembinaan & Pendampingan Orang Tua:
          </strong>
          {attendance.unexcused > 0 ? (
            <p className="leading-relaxed">
              • Terdapat <strong>{attendance.unexcused} sesi ketidakhadiran tanpa keterangan (alpa)</strong>. Mohon bantuan bapak/ibu orang tua untuk meningkatkan pendampingan kedisiplinan belajar di rumah agar tidak mempengaruhi capaian akhir semester.
            </p>
          ) : (
            <p className="leading-relaxed">
              • Siswa menunjukkan tingkat kedisiplinan dan kehadiran belajar yang sangat baik tanpa catatan alpa. Mohon terus dipertahankan dan didukung proses belajarnya di rumah.
            </p>
          )}
          <p className="leading-relaxed mt-1">
            • Jika terdapat pertanyaan seputar perkembangan akademik atau kendala belajar siswa, silakan berkonsultasi langsung dengan Wali Kelas di nomor kontak yang tertera di atas.
          </p>
        </div>

        {/* Area Tanda Tangan */}
        <div className="grid grid-cols-2 text-center text-xs pt-1 mb-1">
          <div>
            <p className="text-slate-600">Mengetahui,</p>
            <p className="font-bold text-slate-900">Orang Tua / Wali Murid</p>
            <div className="h-10" />
            <p className="border-t border-slate-400 font-bold inline-block min-w-[160px] pt-1 text-slate-950">
              ( {student.parent_name || '...........................................'} )
            </p>
          </div>
          <div>
            <p className="text-slate-600">
              {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
            </p>
            <p className="font-bold text-slate-900">Wali Kelas</p>
            <div className="h-10" />
            <p className="border-t border-slate-400 font-bold inline-block min-w-[160px] pt-1 text-slate-950">
              {student.class_group?.homeroom_teacher?.name || '( ........................................... )'}
            </p>
          </div>
        </div>

        {/* Footer Dokumen Digital */}
        <div className="pt-1.5 border-t border-slate-200 text-center text-[10px] text-slate-400">
          Dokumen resmi diterbitkan melalui appleEdu Academic Management System • {school.name} • Dicetak tanggal {new Date().toLocaleString('id-ID')}
        </div>
      </div>

      {/* Strict Print CSS Rules */}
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
            max-height: 278mm !important;
            overflow: hidden !important;
            page-break-after: avoid !important;
            page-break-inside: avoid !important;
            break-after: avoid !important;
            break-inside: avoid !important;
          }
        }
      `}</style>

      {/* Official Student Report Card Modal (A4 Printable & PDF) */}
      <StudentReportCardModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        items={reportCardItems}
        studentName={student.name}
        studentNis={student.nis || student.nisn || undefined}
        studentNisn={student.nisn || undefined}
        classGroupName={student.class_group?.name}
        homeroomTeacherName={student.class_group?.homeroom_teacher?.name}
        schoolName={school.name}
      />
    </div>
  )
}
