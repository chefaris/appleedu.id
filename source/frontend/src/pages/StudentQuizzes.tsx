import { useEffect, useState } from 'react'
import { BookOpenCheck, Clock3, FileQuestion, Play, Trophy } from 'lucide-react'
import { Link } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge, Button, Card } from '@/components/ui'
import { quizApi, type Quiz } from '@/features/quiz/api'

export default function StudentQuizzes() {
  const [items, setItems] = useState<Quiz[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    quizApi.student.list()
      .then(result => {
        if (active) setItems(result.data)
      })
      .catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'Gagal memuat kuis.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  return (
    <AppShell title="Quiz & Ujian">
      <PageHeader eyebrow="Assessment" title="Quiz & Ujian" description="Kerjakan evaluasi sesuai jadwal. Jawaban tersimpan selama ujian berlangsung." />
      {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {loading
          ? [1, 2, 3].map(item => <Card key={item} className="h-56 animate-pulse bg-slate-100" />)
          : items.map(quiz => {
            const now = Date.now()
            const closed = Boolean(quiz.closes_at && new Date(quiz.closes_at).getTime() < now)
            const notOpen = Boolean(quiz.opens_at && new Date(quiz.opens_at).getTime() > now)
            const exhausted = (quiz.attempts_used ?? 0) >= quiz.max_attempts
            const canResume = Boolean(quiz.active_attempt_id)
            const disabled = !canResume && (closed || notOpen || exhausted)
            const status = closed ? 'Ditutup' : notOpen ? 'Belum dibuka' : exhausted ? 'Attempt habis' : 'Tersedia'

            return (
              <Card key={quiz.id} className="p-5">
                <div className="flex items-start justify-between">
                  <div className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-blue-700"><FileQuestion size={19} /></div>
                  <Badge tone={closed || exhausted ? 'red' : notOpen ? 'amber' : 'green'}>{status}</Badge>
                </div>
                <h2 className="mt-5 font-semibold">{quiz.title}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {quiz.classroom?.teaching_assignment?.subject?.name ?? quiz.classroom?.title}
                  {quiz.classroom?.teaching_assignment?.teacher?.name ? ` • ${quiz.classroom.teaching_assignment.teacher.name}` : ''}
                </p>
                <div className="mt-5 grid grid-cols-3 gap-2">
                  <Mini icon={<FileQuestion />} label="Soal" value={String(quiz.questions_count ?? 0)} />
                  <Mini icon={<Clock3 />} label="Waktu" value={`${quiz.time_limit_minutes}m`} />
                  <Mini icon={<Trophy />} label="Terbaik" value={quiz.best_score != null ? String(quiz.best_score) : '—'} />
                </div>
                <p className="mt-4 text-xs text-slate-500">
                  Attempt {quiz.attempts_used ?? 0}/{quiz.max_attempts}
                  {quiz.opens_at && notOpen ? ` • Dibuka ${formatDate(quiz.opens_at)}` : ''}
                  {quiz.closes_at ? ` • Tutup ${formatDate(quiz.closes_at)}` : ''}
                </p>
                <Link to={canResume ? `/quiz/attempts/${quiz.active_attempt_id}` : `/quiz/${quiz.id}`}>
                  <Button className="mt-4 w-full" variant="dark" disabled={disabled}>
                    <Play size={15} />{canResume ? 'Lanjutkan attempt' : disabled ? status : 'Buka kuis'}
                  </Button>
                </Link>
              </Card>
            )
          })}
      </div>
      {!loading && !error && items.length === 0 && (
        <Card className="mt-5 border-dashed p-8 text-center shadow-none">
          <BookOpenCheck className="mx-auto text-slate-300" />
          <p className="mt-3 text-sm font-semibold">Belum ada kuis tersedia</p>
          <p className="mt-1 text-xs text-slate-500">Kuis akan muncul setelah guru memublikasikannya untuk kelasmu.</p>
        </Card>
      )}
    </AppShell>
  )
}

function Mini({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-2.5">
      <div className="text-slate-400">{icon}</div>
      <b className="mt-2 block text-sm">{value}</b>
      <span className="text-[9px] text-slate-500">{label}</span>
    </div>
  )
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value))
}
