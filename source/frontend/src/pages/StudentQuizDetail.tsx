import { useEffect, useState } from 'react'
import { ArrowLeft, Clock3, FileQuestion, Play, RotateCcw, ShieldCheck } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { Badge, Button, Card } from '@/components/ui'
import { quizApi, type Quiz } from '@/features/quiz/api'

export default function StudentQuizDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [quiz, setQuiz] = useState<Quiz | null>(null)
  const [loading, setLoading] = useState(true)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    quizApi.student.get(Number(id))
      .then(result => {
        if (active) setQuiz(result.data)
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
  }, [id])

  const activeAttempt = quiz?.attempt_history?.find(attempt => attempt.status === 'in_progress')
  const now = Date.now()
  const notOpen = Boolean(quiz?.opens_at && new Date(quiz.opens_at).getTime() > now)
  const closed = Boolean(quiz?.closes_at && new Date(quiz.closes_at).getTime() < now)
  const attemptsExhausted = Boolean(quiz && (quiz.attempts_used ?? 0) >= quiz.max_attempts)
  const canStart = Boolean(activeAttempt || (!notOpen && !closed && !attemptsExhausted))

  async function start() {
    if (!quiz || !canStart) return
    if (activeAttempt) {
      navigate(`/quiz/attempts/${activeAttempt.id}`)
      return
    }

    setStarting(true)
    setError('')
    try {
      const result = await quizApi.student.start(quiz.id)
      navigate(`/quiz/attempts/${result.data.id}`)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Tidak dapat memulai kuis.')
    } finally {
      setStarting(false)
    }
  }

  if (loading) return <AppShell title="Quiz"><Card className="h-64 animate-pulse bg-slate-100" /></AppShell>
  if (!quiz) {
    return (
      <AppShell title="Quiz">
        <Card className="mx-auto max-w-3xl p-8 text-center">
          <h2 className="font-semibold">Kuis tidak dapat dibuka</h2>
          <p className="mt-2 text-sm text-slate-500">{error || 'Kuis tidak ditemukan atau tidak tersedia untuk akunmu.'}</p>
          <Link to="/quiz"><Button className="mt-5" variant="secondary"><ArrowLeft size={15} />Kembali ke daftar kuis</Button></Link>
        </Card>
      </AppShell>
    )
  }

  return (
    <AppShell title="Quiz">
      <Link to="/quiz" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500"><ArrowLeft size={14} />Semua kuis</Link>
      <div className="mx-auto mt-5 max-w-3xl">
        <Card className="overflow-hidden">
          <div className="border-b border-slate-100 bg-slate-950 p-7 text-white">
            <Badge tone="blue">{quiz.classroom?.teaching_assignment?.subject?.name ?? 'Assessment'}</Badge>
            <h2 className="mt-4 text-2xl font-semibold">{quiz.title}</h2>
            {quiz.description && <p className="mt-2 text-sm text-slate-300">{quiz.description}</p>}
          </div>
          <div className="p-6">
            <div className="grid gap-3 sm:grid-cols-3">
              <Info icon={<FileQuestion />} value={String(quiz.questions_count ?? 0)} label="Jumlah soal" />
              <Info icon={<Clock3 />} value={`${quiz.time_limit_minutes} menit`} label="Batas waktu" />
              <Info icon={<RotateCcw />} value={`${quiz.max_attempts}x`} label="Maks. attempt" />
            </div>
            <div className="mt-6 rounded-2xl border border-blue-100 bg-blue-50 p-4">
              <div className="flex gap-3">
                <ShieldCheck className="mt-0.5 text-blue-700" size={20} />
                <div>
                  <p className="text-sm font-semibold text-blue-950">Sebelum memulai</p>
                  <p className="mt-1 text-xs leading-5 text-blue-700">Timer dimulai saat kuis dimulai. Jawaban tersimpan otomatis. Saat waktu habis, server akan mengirim jawaban secara otomatis.</p>
                </div>
              </div>
            </div>
            {quiz.instructions && (
              <div className="mt-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Instruksi guru</p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{quiz.instructions}</p>
              </div>
            )}
            {(notOpen || closed || attemptsExhausted) && !activeAttempt && (
              <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                {notOpen && quiz.opens_at
                  ? `Kuis dibuka ${formatDate(quiz.opens_at)}.`
                  : closed
                    ? 'Waktu pengerjaan kuis sudah berakhir.'
                    : 'Batas attempt kuis sudah tercapai.'}
              </div>
            )}
            {error && <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">Attempt digunakan: {quiz.attempts_used ?? 0}/{quiz.max_attempts}</p>
              <Button variant="dark" disabled={starting || !canStart} onClick={start}>
                <Play size={15} />{starting ? 'Menyiapkan...' : activeAttempt ? 'Lanjutkan kuis' : 'Mulai kuis'}
              </Button>
            </div>
          </div>
        </Card>
        {quiz.attempt_history?.length ? (
          <Card className="mt-5 p-5">
            <h3 className="font-semibold">Riwayat attempt</h3>
            <div className="mt-3 divide-y divide-slate-100">
              {quiz.attempt_history.map(attempt => (
                <div key={attempt.id} className="flex items-center gap-3 py-3">
                  <div className="flex-1">
                    <p className="text-sm font-medium">Attempt {attempt.attempt_no}</p>
                    <p className="text-xs text-slate-500">{attempt.status} • {attempt.submitted_at ? formatDate(attempt.submitted_at) : 'belum selesai'}</p>
                  </div>
                  {attempt.total_score != null && <b>{attempt.total_score}</b>}
                  {attempt.status === 'in_progress'
                    ? <Button variant="secondary" onClick={() => navigate(`/quiz/attempts/${attempt.id}`)}>Lanjutkan</Button>
                    : <Link to={`/quiz/results/${attempt.id}`}><Button variant="secondary">Hasil</Button></Link>}
                </div>
              ))}
            </div>
          </Card>
        ) : null}
      </div>
    </AppShell>
  )
}

function Info({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-4">
      <div className="text-blue-700">{icon}</div>
      <b className="mt-3 block">{value}</b>
      <span className="text-xs text-slate-500">{label}</span>
    </div>
  )
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value))
}
