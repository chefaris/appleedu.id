import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { BookOpen, CheckCircle2, ClipboardCheck, FileQuestion, Plus } from 'lucide-react'
import { Link } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { PageHeader } from '@/components/shared/PageHeader'
import { SectionTitle } from '@/components/shared/SectionTitle'
import { Badge, Button, Card } from '@/components/ui'
import { assignmentApi } from '@/features/assignment/api'
import { classroomApi, type Classroom } from '@/features/classroom/api'
import { quizApi } from '@/features/quiz/api'
import { useAuth } from '@/features/auth/AuthContext'

export default function TeacherDashboard() {
  const { user } = useAuth()
  const [classes, setClasses] = useState<Classroom[]>([])
  const [pendingAssignments, setPendingAssignments] = useState<number | null>(null)
  const [pendingQuizReviews, setPendingQuizReviews] = useState<number | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      classroomApi.teacher.list(),
      assignmentApi.teacher.list(),
      quizApi.teacher.list(),
    ]).then(([classrooms, assignments, quizzes]) => {
      if (!active) return
      setClasses(classrooms.data)
      setPendingAssignments(assignments.data.reduce((total, item) => total + (item.pending_review_count ?? 0), 0))
      setPendingQuizReviews(quizzes.data.reduce((total, item) => total + (item.pending_review_count ?? 0), 0))
    }).catch((cause: unknown) => {
      if (active) setError(cause instanceof Error ? cause.message : 'Gagal memuat ringkasan guru.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  const published = useMemo(() => classes.filter(item => item.status === 'published').length, [classes])
  const materials = useMemo(() => classes.reduce((total, item) => total + (item.materials_count ?? 0), 0), [classes])
  const name = user?.name?.trim().replace(/[.]+$/, '') || 'Guru'

  return <AppShell title="Ringkasan Guru">
    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">Selamat datang, {name}.</h2>
        <p className="text-xs text-slate-500 mt-0.5">Kelola kelas digital, susun materi, dan pantau kesiapan konten untuk siswa.</p>
      </div>
      <Link to="/teacher/classrooms">
        <Button size="sm" className="h-9 gap-1.5"><Plus size={15}/>Kelola kelas</Button>
      </Link>
    </div>
    {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">{error}</div>}
    <div className="grid gap-2.5 grid-cols-2 lg:grid-cols-4">
      <Stat icon={<BookOpen size={16}/>} n={loading ? '…' : String(classes.length)} t="Kelas digital" note={loading ? 'Memuat' : `${published} dipublikasikan`}/>
      <Stat icon={<CheckCircle2 size={16}/>} n={loading ? '…' : String(materials)} t="Materi dibuat" note="Materi akademik"/>
      <Stat icon={<ClipboardCheck size={16}/>} n={loading || pendingAssignments === null ? '…' : String(pendingAssignments)} t="Tugas perlu dinilai" note="Submission terkirim"/>
      <Stat icon={<FileQuestion size={16}/>} n={loading || pendingQuizReviews === null ? '…' : String(pendingQuizReviews)} t="Kuis perlu dinilai" note="Jawaban review"/>
    </div>
    <div className="mt-4 grid gap-3.5 lg:grid-cols-[1.25fr_.75fr]">
      <Card className="p-3.5 border border-slate-200/90 shadow-2xs">
        <SectionTitle title="Kelas yang Anda kelola"/>
        <div className="overflow-hidden rounded-xl border border-slate-100">
          {loading ? <div className="space-y-2 p-3" aria-label="Memuat kelas"><div className="h-10 animate-pulse rounded-lg bg-slate-100"/><div className="h-10 animate-pulse rounded-lg bg-slate-100"/></div>
            : classes.length ? classes.slice(0, 4).map((item, index) => <div className={`flex items-center justify-between gap-3 px-3 py-2.5 ${index ? 'border-t border-slate-100' : ''}`} key={item.id}>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <b className="truncate text-xs font-semibold text-slate-800">{item.title}</b>
                  <Badge tone={item.status === 'published' ? 'green' : 'amber'}>{item.status}</Badge>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">{item.teaching_assignment?.class_group?.name} • {item.materials_count ?? 0} materi</p>
              </div>
              <Link to={`/teacher/classrooms/${item.id}`} className="shrink-0">
                <Button variant="dark" size="sm" className="h-7 px-2.5 text-[11px]">Buka builder</Button>
              </Link>
            </div>)
            : <div className="p-4 text-center text-xs text-slate-500">{error ? 'Kelas belum dapat dimuat.' : 'Belum ada kelas digital.'}</div>}
        </div>
      </Card>
      <Card className="p-3.5 border border-slate-200/90 shadow-2xs flex flex-col justify-between">
        <div>
          <SectionTitle title="Alur kerja guru"/>
          <div className="space-y-1.5">
            {[
              ['1', 'Buat Bab / Topik', 'Susun alur bab pembelajaran di kelas.'],
              ['2', 'Unggah Materi Ajar', 'Modul ajar teks, video, PDF, & tautan.'],
              ['3', 'Beri Tugas & Kuis', 'Uji pemahaman siswa & periksa hasil.'],
              ['4', 'Pantau di Gradebook', 'Rekap nilai akhir & cetak rapor siswa.'],
            ].map(([number, title, description]) => (
              <div key={number} className="flex items-center gap-2.5 rounded-xl border border-slate-100 bg-slate-50/50 p-2 text-xs">
                <div className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-blue-50 text-[11px] font-bold text-blue-700">
                  {number}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-800 truncate text-xs">{title}</p>
                  <p className="text-[10px] text-slate-400 truncate">{description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  </AppShell>
}

function Stat({ icon, n, t, note }: { icon: ReactNode; n: string; t: string; note: string }) {
  return (
    <Card className="p-3 border border-slate-200/90 shadow-2xs hover:border-slate-300 transition">
      <div className="flex items-center gap-2.5">
        <div className="grid h-8.5 w-8.5 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600 shadow-2xs">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-lg font-bold font-mono tracking-tight text-slate-900 leading-none">{n}</p>
          <p className="text-xs font-semibold text-slate-700 truncate mt-0.5">{t}</p>
          <p className="text-[10px] text-slate-400 truncate mt-0.5">{note}</p>
        </div>
      </div>
    </Card>
  )
}
