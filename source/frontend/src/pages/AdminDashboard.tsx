import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Layers,
  ScanLine,
  ShieldAlert,
  Users,
} from 'lucide-react'
import { Link } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { Card } from '@/components/ui'
import { apiRequest } from '@/lib/api/client'
import { academicApi, type AcademicYear, type Overview, type Semester } from '@/features/academic/api'
import { useTenant } from '@/TenantContext'

type AttendanceSummary = {
  records: number
  present: number
  late: number
  sick: number
  permission: number
  absent: number
  dispensation?: number
  presence_rate?: number
}

type AtRiskStudent = {
  id: number
  name: string
  username: string
  class_name: string
  absent_count: number
  late_count: number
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
  presence_rate: number
}

type AttendanceSessionItem = {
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
      teacher?: { id: number; name: string }
      class_group?: { id: number; name: string }
      subject?: { id: number; code: string; name: string }
    }
  }
}

type AttendancePayload = {
  overall: AttendanceSummary
  today: AttendanceSummary
  sessions_total: number
  classes: ClassSummary[]
  at_risk_students: AtRiskStudent[]
  latest_sessions: AttendanceSessionItem[]
}

type Data<T> = { data: T }

export default function AdminDashboard() {
  const { tenant } = useTenant()
  const schoolName = tenant?.name || tenant?.school_name || 'Pratama Kreatif Mandiri'

  const [overview, setOverview] = useState<Overview | null>(null)
  const [activeYear, setActiveYear] = useState<AcademicYear | null>(null)
  const [activeSemester, setActiveSemester] = useState<Semester | null>(null)
  const [attendance, setAttendance] = useState<AttendancePayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadDashboard() {
      try {
        setLoading(true)
        setError('')

        const [ovRes, yearsRes, semsRes, attRes] = await Promise.allSettled([
          academicApi.overview(),
          academicApi.years(),
          academicApi.semesters(),
          apiRequest<Data<AttendancePayload>>('/admin/academic/attendance-analytics?period=all'),
        ])

        if (!active) return

        if (ovRes.status === 'fulfilled') {
          setOverview(ovRes.value.data)
        }
        if (yearsRes.status === 'fulfilled') {
          const actY = yearsRes.value.data.find((y) => y.is_active) ?? yearsRes.value.data[0] ?? null
          setActiveYear(actY)
        }
        if (semsRes.status === 'fulfilled') {
          const actS = semsRes.value.data.find((s) => s.is_active) ?? semsRes.value.data[0] ?? null
          setActiveSemester(actS)
        }
        if (attRes.status === 'fulfilled') {
          setAttendance(attRes.value.data)
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Gagal memuat data ringkasan admin.')
        }
      } finally {
        if (active) {
          setLoading(false)
        }
      }
    }

    loadDashboard()
    return () => {
      active = false
    }
  }, [])

  const attendanceRate = useMemo(() => {
    if (!attendance?.overall) return '0.0'
    if (typeof attendance.overall.presence_rate === 'number') {
      return attendance.overall.presence_rate.toFixed(1)
    }
    const total = attendance.overall.records || 0
    if (total === 0) return '0.0'
    const presentAndLate = (attendance.overall.present || 0) + (attendance.overall.late || 0)
    return ((presentAndLate / total) * 100).toFixed(1)
  }, [attendance])

  const openSessionsCount = useMemo(() => {
    if (!attendance?.latest_sessions) return 0
    return attendance.latest_sessions.filter((s) => s.status === 'open').length
  }, [attendance])

  const atRiskList = useMemo(() => {
    return attendance?.at_risk_students || []
  }, [attendance])

  return (
    <AppShell title="Ringkasan Operasional">
      {/* 1. Header Bersih, Profesional dengan Aksen Khas appleEdu */}
      <div className="mb-6 flex flex-col gap-4 border-b border-slate-200/80 pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold tracking-wider uppercase text-blue-700">
              {schoolName} • PUSAT OPERASIONAL ADMIN
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              Sistem Normal
            </span>
          </div>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Ringkasan Operasional
          </h1>
          <p className="mt-1 text-xs text-slate-500 sm:text-sm">
            <span className="font-semibold text-blue-900">
              {activeYear ? `Tahun Ajaran ${activeYear.name}` : 'Tahun Ajaran Berjalan'}
              {activeSemester ? ` • Semester ${activeSemester.name}` : ''}
            </span>{' '}
            — Monitoring aktivitas pembelajaran, rekapitulasi kehadiran, dan evaluasi sekolah harian.
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <Link
            to="/attendance"
            className="inline-flex min-h-10 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-500/20 transition hover:bg-blue-700"
          >
            <ScanLine size={15} />
            Buka Analitik Presensi
          </Link>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {/* 2. Empat Kartu Metrik Inti (Tenang, Tipografi Bersih, Aksen appleEdu) */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Metrik 1: Rasio Kehadiran */}
        <Card className="p-5 transition hover:border-blue-300 hover:shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold tracking-wider uppercase text-blue-700">
              Kehadiran Sekolah
            </span>
            <span className="whitespace-nowrap shrink-0 rounded-md border border-blue-200/90 bg-blue-50/80 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
              Akumulatif
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-blue-700">
              {loading ? '…' : `${attendanceRate}%`}
            </span>
            <span className="text-xs font-medium text-slate-500">Rata-rata</span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500 border-t border-slate-100 pt-2.5">
            {attendance?.overall?.present ?? 0} Hadir • {attendance?.overall?.late ?? 0} Telat • {(attendance?.overall?.sick ?? 0) + (attendance?.overall?.permission ?? 0) + (attendance?.overall?.absent ?? 0)} Izin/Alpa
          </p>
        </Card>

        {/* Metrik 2: Sesi Presensi KBM */}
        <Card className="p-5 transition hover:border-blue-200 hover:shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-500">
              Sesi KBM Tercatat
            </span>
            {openSessionsCount > 0 ? (
              <span className="whitespace-nowrap shrink-0 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                {openSessionsCount} Sesi Terbuka
              </span>
            ) : (
              <span className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                Semua Ditutup
              </span>
            )}
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900">
              {loading ? '…' : attendance?.sessions_total ?? 0}
            </span>
            <span className="text-xs text-slate-500">Total Sesi Presensi</span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500 border-t border-slate-100 pt-2.5">
            {attendance?.overall?.records ?? 0} catatan kehadiran siswa tersimpan
          </p>
        </Card>

        {/* Metrik 3: Siswa & Rombel */}
        <Card className="p-5 transition hover:border-blue-200 hover:shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-500">
              Peserta Didik
            </span>
            <span className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600">
              Terdaftar
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900">
              {loading ? '…' : overview?.students ?? 0}
            </span>
            <span className="text-xs text-slate-500">Siswa Aktif</span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500 border-t border-slate-100 pt-2.5">
            Tersebar di {overview?.classes ?? 0} rombongan belajar
          </p>
        </Card>

        {/* Metrik 4: Tenaga Pendidik */}
        <Card className="p-5 transition hover:border-blue-200 hover:shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-slate-500">
              Tenaga Pendidik
            </span>
            <span className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-600">
              {overview?.majors ?? 0} Jurusan
            </span>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-bold tracking-tight text-slate-900">
              {loading ? '…' : overview?.teachers ?? 0}
            </span>
            <span className="text-xs text-slate-500">Guru Aktif</span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500 border-t border-slate-100 pt-2.5">
            Mengampu {overview?.subjects ?? 0} mata pelajaran kurikulum
          </p>
        </Card>
      </div>

      {/* 3. Dua Panel Fungsional Utama (Informasi Nyata, Bukan Tombol Duplikat) */}
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.25fr_.75fr]">
        {/* Panel Kiri: Aktivitas Sesi Pembelajaran & Presensi Berjalan */}
        <Card className="p-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-sm font-bold tracking-tight text-slate-900">
                Log Sesi Pembelajaran Terkini
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Aktivitas pembukaan presensi kelas oleh guru pengampu mata pelajaran.
              </p>
            </div>
            <Link
              to="/attendance"
              className="text-xs font-semibold text-blue-600 hover:text-blue-800"
            >
              Semua Sesi →
            </Link>
          </div>

          <div className="mt-4">
            {attendance?.latest_sessions && attendance.latest_sessions.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {attendance.latest_sessions.slice(0, 6).map((session) => {
                  const classGroup =
                    session.classroom?.teaching_assignment?.class_group?.name || 'Rombel'
                  const subject =
                    session.classroom?.teaching_assignment?.subject?.name ||
                    session.title ||
                    'Presensi Pembelajaran'
                  const teacher =
                    session.classroom?.teaching_assignment?.teacher?.name ||
                    session.creator?.name ||
                    'Guru Pengampu'

                  const isOpen = session.status === 'open'

                  return (
                    <div
                      key={session.id}
                      className="flex items-center justify-between py-3.5 text-xs transition hover:bg-slate-50/70 -mx-2 px-2 rounded-lg"
                    >
                      <div className="min-w-0 flex-1 pr-4">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-slate-900 truncate">{subject}</p>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              isOpen
                                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {isOpen ? 'Terbuka' : 'Selesai'}
                          </span>
                        </div>
                        <p className="mt-1 text-[11px] text-slate-500 truncate">
                          <span className="font-medium text-slate-700">{classGroup}</span> • Pengampu: {teacher}
                        </p>
                      </div>

                      <div className="text-right shrink-0">
                        <p className="font-medium text-slate-800">
                          {session.records_count} siswa diabsen
                        </p>
                        <p className="mt-0.5 text-[10px] text-slate-400">
                          {session.opens_at ? session.opens_at.slice(0, 16).replace('T', ' ') : '-'}
                        </p>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="py-12 text-center text-xs text-slate-400">
                Belum ada aktivitas sesi presensi tercatat.
              </div>
            )}
          </div>
        </Card>

        {/* Panel Kanan: Siswa Perlu Perhatian (At-Risk Attendance untuk BK / Wali Kelas) */}
        <Card className="p-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-1.5">
                <h2 className="text-sm font-bold tracking-tight text-slate-900">
                  Perhatian Khusus Siswa
                </h2>
                {atRiskList.length > 0 && (
                  <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                    {atRiskList.length}
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                Indikasi absensi tinggi untuk koordinasi Wali Kelas & BK.
              </p>
            </div>
            <Link
              to="/attendance"
              className="whitespace-nowrap shrink-0 text-xs font-semibold text-blue-600 hover:text-blue-800"
            >
              Kelola →
            </Link>
          </div>

          <div className="mt-4">
            {atRiskList.length > 0 ? (
              <div className="space-y-3">
                {atRiskList.slice(0, 5).map((student) => (
                  <div
                    key={student.id}
                    className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-white p-3 text-xs transition hover:border-slate-300"
                  >
                    <div className="min-w-0 flex-1 pr-3">
                      <p className="font-semibold text-slate-900 truncate">{student.name}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                        {student.class_name} • ID: {student.username}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {student.absent_count > 0 && (
                        <span className="rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[10px] font-semibold text-red-700">
                          {student.absent_count} Alpa
                        </span>
                      )}
                      {student.late_count > 0 && (
                        <span className="rounded border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                          {student.late_count} Telat
                        </span>
                      )}
                    </div>
                  </div>
                ))}

                <p className="text-center text-[11px] text-slate-400 pt-2">
                  Data sinkron otomatis dengan buku presensi guru.
                </p>
              </div>
            ) : (
              <div className="py-10 text-center">
                <CheckCircle2 size={32} className="mx-auto text-emerald-500 opacity-80" />
                <p className="mt-2 text-xs font-semibold text-slate-800">
                  Kondisi Kehadiran Kondusif
                </p>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Tidak ditemukan siswa dengan alpa atau keterlambatan berlebih saat ini.
                </p>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* 4. Rekapitulasi Kehadiran per Rombel (Bird-Eye View Sekolah) */}
      {attendance?.classes && attendance.classes.length > 0 && (
        <div className="mt-6">
          <Card className="p-6">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-sm font-bold tracking-tight text-slate-900">
                  Distribusi Kehadiran per Rombongan Belajar
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  Pemantauan komparasi tingkat partisipasi siswa antar kelas.
                </p>
              </div>
              <span className="text-[11px] text-slate-500 font-medium">
                {attendance.classes.length} Rombel Aktif
              </span>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {attendance.classes.map((cls) => {
                const rate = cls.presence_rate ?? 0
                return (
                  <div
                    key={cls.id}
                    className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-4 transition hover:bg-white hover:border-blue-200"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-xs text-slate-900 truncate">
                        {cls.name}
                      </span>
                      <span
                        className={`text-[11px] font-bold ${
                          rate >= 80
                            ? 'text-blue-700'
                            : rate > 0
                            ? 'text-amber-700'
                            : 'text-slate-400'
                        }`}
                      >
                        {rate.toFixed(1)}%
                      </span>
                    </div>

                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          rate >= 80 ? 'bg-blue-600' : 'bg-amber-500'
                        }`}
                        style={{ width: `${Math.min(100, Math.max(0, rate))}%` }}
                      />
                    </div>

                    <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500">
                      <span>{cls.total_students} siswa</span>
                      <span>{cls.records} presensi</span>
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  )
}
