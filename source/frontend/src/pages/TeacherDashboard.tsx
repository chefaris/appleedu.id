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

  return <AppShell title="Ringkasan Guru" hideSearch>
    <PageHeader eyebrow="appleEdu • Kelas Digital" title={`Selamat datang, ${name}.`} description="Kelola kelas digital, susun materi, dan pantau kesiapan konten untuk siswa." action={<Link to="/teacher/classrooms"><Button><Plus size={16}/>Kelola kelas</Button></Link>}/>
    {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <Stat icon={<BookOpen/>} n={loading ? '…' : String(classes.length)} t="Kelas digital" note={loading ? 'Memuat' : `${published} dipublikasikan`}/>
      <Stat icon={<CheckCircle2/>} n={loading ? '…' : String(materials)} t="Materi dibuat" note="Materi akademik"/>
      <Stat icon={<ClipboardCheck/>} n={loading || pendingAssignments === null ? '…' : String(pendingAssignments)} t="Tugas perlu dinilai" note="Tugas terkumpul"/>
      <Stat icon={<FileQuestion/>} n={loading || pendingQuizReviews === null ? '…' : String(pendingQuizReviews)} t="Kuis perlu dinilai" note="Jawaban kuis menunggu penilaian"/>
    </div>
    <div className="mt-7 grid gap-5 xl:grid-cols-[1.35fr_.65fr]">
      <Card className="p-5">
        <SectionTitle eyebrow="Kelas digital" title="Kelas yang Anda kelola"/>
        <div className="overflow-hidden rounded-xl border border-slate-100">
          {loading ? <div className="space-y-3 p-4" aria-label="Memuat kelas"><div className="h-12 animate-pulse rounded-lg bg-slate-100"/><div className="h-12 animate-pulse rounded-lg bg-slate-100"/></div>
            : classes.length ? classes.slice(0, 4).map((item, index) => <div className={`grid items-center gap-4 px-4 py-4 sm:grid-cols-[1fr_auto] ${index ? 'border-t border-slate-100' : ''}`} key={item.id}>
              <div><div className="flex flex-wrap items-center gap-2"><b className="text-sm font-semibold text-slate-800">{item.title}</b><Badge tone={item.status === 'published' ? 'green' : 'amber'}>{item.status}</Badge></div><p className="mt-1 text-xs text-slate-400">{item.teaching_assignment?.class_group?.name} • {item.materials_count ?? 0} materi</p></div>
              <Link to={`/teacher/classrooms/${item.id}`}><Button variant="dark" size="sm">Buka builder</Button></Link>
            </div>)
            : <div className="p-6 text-center text-xs text-slate-500">{error ? 'Kelas belum dapat dimuat.' : 'Belum ada kelas digital.'}</div>}
        </div>
      </Card>
      <Card className="p-5">
        <SectionTitle eyebrow="Langkah berikutnya" title="Alur kerja guru"/>
        <div className="space-y-3">{[['1', 'Buat bab', 'Susun topik belajar'], ['2', 'Tambah materi', 'Teks, video, PDF, tautan'], ['3', 'Publikasikan', 'Buka untuk siswa']].map(([number, title, description]) => <div key={number} className="flex gap-3 rounded-xl border border-slate-100 p-3"><div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-xs font-bold text-blue-700">{number}</div><div><p className="text-sm font-semibold">{title}</p><p className="mt-1 text-xs text-slate-500">{description}</p></div></div>)}</div>
      </Card>
    </div>
  </AppShell>
}

function Stat({ icon, n, t, note }: { icon: ReactNode; n: string; t: string; note: string }) {
  return <Card className="p-5"><div className="flex items-start justify-between"><div className="grid h-10 w-10 place-items-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600">{icon}</div><span className="text-[11px] text-slate-400">{note}</span></div><p className="mt-5 text-2xl font-semibold tracking-tight">{n}</p><p className="mt-1 text-xs text-slate-500">{t}</p></Card>
}
