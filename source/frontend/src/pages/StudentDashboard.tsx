import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  FileQuestion,
  GraduationCap,
  TrendingUp,
} from 'lucide-react'
import { Link } from 'react-router'
import { motion } from 'motion/react'
import AppShell from '@/components/layout/AppShell'
import { PageHeader } from '@/components/shared/PageHeader'
import { SectionTitle } from '@/components/shared/SectionTitle'
import { Badge, Button, Card, Progress } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthContext'
import { assignmentApi, type Assignment } from '@/features/assignment/api'
import { classroomApi, type Classroom } from '@/features/classroom/api'
import { gradeApi, type StudentGradeSummary } from '@/features/grades/api'
import { quizApi, type Quiz } from '@/features/quiz/api'
import { gamificationApi, type GamificationOverview } from '@/features/gamification/api'
import { StudentGamificationWidget } from '@/features/gamification/StudentGamificationWidget'

type DashboardTask = {
  id: number
  title: string
  subject: string
  dueAt: string | null
  href: string
  kind: 'Tugas' | 'Kuis'
}

export default function StudentDashboard() {
  const { user } = useAuth()
  const [classes, setClasses] = useState<Classroom[]>([])
  const [assignments, setAssignments] = useState<Assignment[]>([])
  const [quizzes, setQuizzes] = useState<Quiz[]>([])
  const [grades, setGrades] = useState<StudentGradeSummary[]>([])
  const [gamification, setGamification] = useState<GamificationOverview | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadErrors, setLoadErrors] = useState<string[]>([])

  useEffect(() => {
    let active = true

    async function loadDashboard() {
      const results = await Promise.allSettled([
        classroomApi.student.list(),
        assignmentApi.student.list(),
        quizApi.student.list(),
        gradeApi.student.list(),
        gamificationApi.getOverview(),
      ])

      if (!active) return

      const errors: string[] = []
      if (results[0].status === 'fulfilled') setClasses(results[0].value.data)
      else errors.push('kelas')
      if (results[1].status === 'fulfilled') setAssignments(results[1].value.data)
      else errors.push('tugas')
      if (results[2].status === 'fulfilled') setQuizzes(results[2].value.data)
      else errors.push('kuis')
      if (results[3].status === 'fulfilled') setGrades(results[3].value.data)
      else errors.push('nilai')
      if (results[4].status === 'fulfilled') setGamification(results[4].value)

      setLoadErrors(errors)
      setLoading(false)
    }

    void loadDashboard()
    return () => {
      active = false
    }
  }, [])

  const upcoming = useMemo(() => {
    const now = Date.now()
    const pendingAssignments: DashboardTask[] = assignments
      .filter(assignment => !['submitted', 'late', 'graded', 'returned'].includes(assignment.student_submission?.status ?? ''))
      .filter(assignment => !assignment.due_at || new Date(assignment.due_at).getTime() >= now)
      .map(assignment => ({
        id: assignment.id,
        title: assignment.title,
        subject: assignment.classroom?.teaching_assignment?.subject?.name ?? assignment.classroom?.title ?? 'Kelas',
        dueAt: assignment.due_at ?? null,
        href: `/assignments/${assignment.id}`,
        kind: 'Tugas',
      }))
    const availableQuizzes: DashboardTask[] = quizzes
      .filter(quiz => (quiz.active_attempt_id != null || (quiz.attempts_used ?? 0) < quiz.max_attempts)
        && (!quiz.closes_at || new Date(quiz.closes_at).getTime() >= now))
      .map(quiz => ({
        id: quiz.id,
        title: quiz.title,
        subject: quiz.classroom?.teaching_assignment?.subject?.name ?? quiz.classroom?.title ?? 'Kelas',
        dueAt: quiz.closes_at ?? null,
        href: quiz.active_attempt_id ? `/quiz/attempts/${quiz.active_attempt_id}` : `/quiz/${quiz.id}`,
        kind: 'Kuis',
      }))

    return [...pendingAssignments, ...availableQuizzes]
      .sort((a, b) => {
        if (!a.dueAt) return b.dueAt ? 1 : 0
        if (!b.dueAt) return -1
        return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime()
      })
  }, [assignments, quizzes])

  const classCount = classes.length
  const totalMaterials = classes.reduce((total, classroom) => total + (classroom.materials_count ?? 0), 0)
  const completedMaterials = classes.reduce((total, classroom) => total + (classroom.completed_materials_count ?? 0), 0)
  const publishedGrades = grades.flatMap(grade => grade.published && grade.final_grade ? [grade.final_grade.final_score] : [])
  const averageGrade = publishedGrades.length
    ? publishedGrades.reduce((total, grade) => total + grade, 0) / publishedGrades.length
    : null
  const completion = totalMaterials ? Math.round((completedMaterials / totalMaterials) * 100) : 0
  const firstClass = classes[0]
  const hour = new Date().getHours()
  const greeting = hour < 11 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : hour < 18 ? 'Selamat sore' : 'Selamat malam'

  return (
    <AppShell title="Ringkasan Belajar">
      <PageHeader
        eyebrow={new Intl.DateTimeFormat('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date())}
        title={`${greeting}, ${user?.name ?? 'Siswa'}.`}
        description="Lihat kelas, deadline, dan perkembangan belajar yang tercatat di akunmu."
        action={<Link to="/calendar"><Button variant="dark"><CalendarDays size={16} />Lihat jadwal</Button></Link>}
      />

      {loadErrors.length > 0 && (
        <div role="status" className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          Sebagian data belum dapat dimuat: {loadErrors.join(', ')}. Coba muat ulang halaman.
        </div>
      )}

      <div className="mb-6">
        <StudentGamificationWidget
          data={gamification}
          loading={loading}
          onRefresh={() => {
            gamificationApi.getOverview().then(setGamification).catch(() => {})
          }}
        />
      </div>

      <section className="grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(300px,.7fr)]">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative overflow-hidden rounded-[22px] bg-[#0D1B36] p-6 text-white shadow-[0_22px_55px_rgba(15,23,42,.13)] sm:p-7 dashboard-grid"
        >
          <div className="absolute right-0 top-0 h-full w-[42%] bg-gradient-to-l from-blue-600/25 to-transparent" />
          <div className="relative flex h-full flex-col justify-between gap-7">
            <div>
              <Badge tone="blue" className="border-white/10 bg-white/[.08] text-blue-100">Ruang belajarmu</Badge>
              <p className="mt-6 text-xs font-semibold uppercase tracking-[.14em] text-blue-300">
                {firstClass?.teaching_assignment?.subject?.name ?? 'Kelas Saya'}
              </p>
              <h2 className="mt-2 max-w-xl text-2xl font-semibold tracking-[-.035em] sm:text-[30px]">
                {firstClass?.title ?? 'Mulai perjalanan belajarmu'}
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-6 text-slate-300">
                {firstClass
                  ? `${firstClass.teaching_assignment?.teacher?.name ?? 'Guru'} • ${firstClass.teaching_assignment?.class_group?.name ?? 'Kelas aktif'}`
                  : 'Kelas dan materi akan muncul setelah tersedia untuk akunmu.'}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Link to={firstClass ? `/courses/${firstClass.id}` : '/courses'}>
                <Button className="border-white bg-white text-slate-950 hover:border-slate-100 hover:bg-slate-100">
                  <BookOpen size={16} />{firstClass ? 'Lanjutkan belajar' : 'Lihat kelas'}
                </Button>
              </Link>
              <span className="text-xs text-slate-400">{completedMaterials} dari {totalMaterials} materi selesai</span>
            </div>
          </div>
        </motion.div>

        <Card className="p-0">
          <div className="border-b border-slate-100 px-5 py-4">
            <p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Deadline</p>
            <h3 className="mt-1 text-base font-semibold">Agenda terdekat</h3>
          </div>
          {loading ? (
            <div className="space-y-3 p-5">
              {[1, 2, 3].map(item => <div key={item} className="h-12 animate-pulse rounded-lg bg-slate-100" />)}
            </div>
          ) : upcoming.length ? (
            <div className="divide-y divide-slate-100">
              {upcoming.slice(0, 4).map(task => (
                <Link key={`${task.kind}-${task.id}`} to={task.href} className="flex items-start gap-3 px-5 py-4 hover:bg-slate-50">
                  <div className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700">
                    {task.kind === 'Tugas' ? <ClipboardList size={17} /> : <FileQuestion size={17} />}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-sm font-semibold text-slate-800">{task.title}</p>
                      <Badge tone={task.kind === 'Tugas' ? 'amber' : 'blue'}>{task.kind}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-slate-500">{task.subject} • {task.dueAt ? formatDate(task.dueAt) : 'Tanpa deadline'}</p>
                  </div>
                </Link>
              ))}
            </div>
          ) : (
            <div className="p-6 text-center text-sm text-slate-500">Tidak ada tugas atau kuis mendatang.</div>
          )}
        </Card>
      </section>

      <section className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metric icon={<GraduationCap />} label="Ruang belajar" value={loading ? '—' : String(classCount)} note="Kelas digital yang tersedia" />
        <Metric icon={<BookOpen />} label="Materi selesai" value={loading ? '—' : `${completedMaterials}/${totalMaterials}`} note={`${completion}% progres materi`} />
        <Metric icon={<TrendingUp />} label="Rata-rata nilai" value={averageGrade == null ? '—' : averageGrade.toFixed(1)} note={averageGrade == null ? 'Belum ada nilai final' : `${publishedGrades.length} nilai dipublikasikan`} />
        <Metric icon={<Clock3 />} label="Perlu dikerjakan" value={loading ? '—' : String(upcoming.length)} note="Tugas dan kuis mendatang" />
      </section>

      <section className="mt-8">
        <SectionTitle
          eyebrow="Learning space"
          title="Kelas saya"
          action={<Link to="/courses" className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700">Semua kelas <ArrowRight size={15} /></Link>}
        />
        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{[1, 2, 3].map(item => <Card key={item} className="h-36 animate-pulse bg-slate-100" />)}</div>
        ) : classes.length ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {classes.slice(0, 3).map(classroom => (
              <Link key={classroom.id} to={`/courses/${classroom.id}`}>
                <Card className="h-full p-5 transition hover:-translate-y-0.5 hover:shadow-lg">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">{classroom.teaching_assignment?.subject?.name ?? 'Mata pelajaran'}</p>
                      <h3 className="mt-2 font-semibold text-slate-900">{classroom.title}</h3>
                      <p className="mt-1 text-xs text-slate-500">{classroom.teaching_assignment?.class_group?.name}</p>
                    </div>
                    <CheckCircle2 size={18} className="text-blue-600" />
                  </div>
                  <Progress value={classroom.progress_percent ?? 0} className="mt-5 h-2" />
                  <p className="mt-2 text-xs text-slate-500">{classroom.completed_materials_count ?? 0}/{classroom.materials_count ?? 0} materi selesai</p>
                </Card>
              </Link>
            ))}
          </div>
        ) : (
          <Card className="border-dashed p-8 text-center shadow-none">
            <BookOpen className="mx-auto text-slate-300" />
            <p className="mt-3 text-sm font-semibold">Belum ada kelas tersedia</p>
            <p className="mt-1 text-xs text-slate-500">Kelas akan tampil setelah guru memublikasikannya untuk rombelmu.</p>
          </Card>
        )}
      </section>
    </AppShell>
  )
}

function Metric({ icon, label, value, note }: { icon: ReactNode; label: string; value: string; note: string }) {
  return (
    <Card className="flex items-start gap-4 p-4">
      <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-slate-50 text-slate-600">{icon}</div>
      <div className="min-w-0">
        <p className="text-xs font-medium text-slate-500">{label}</p>
        <p className="mt-1 text-xl font-semibold tracking-tight text-slate-950">{value}</p>
        <p className="mt-1 text-[11px] text-slate-400">{note}</p>
      </div>
    </Card>
  )
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}
