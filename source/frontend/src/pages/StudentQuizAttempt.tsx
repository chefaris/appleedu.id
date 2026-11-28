import { useEffect, useMemo, useRef, useState } from 'react'
import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, Clock3, Maximize2, Minimize2, Send, ShieldAlert, ShieldCheck } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { Button, Card } from '@/components/ui'
import { quizApi, type AttemptQuestion, type QuizAttempt } from '@/features/quiz/api'
import { ApiError } from '@/lib/api/client'

export default function StudentQuizAttempt() {
  const { attemptId } = useParams()
  const id = Number(attemptId)
  const navigate = useNavigate()
  const [attempt, setAttempt] = useState<QuizAttempt | null>(null)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [violationCount, setViolationCount] = useState(0)
  const [showViolationWarning, setShowViolationWarning] = useState(false)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const submitGuard = useRef(false)
  const autoSubmitStarted = useRef(false)
  const pendingSaveCount = useRef(0)
  const saveQueue = useRef<Promise<void>>(Promise.resolve())
  const failedAnswers = useRef(new Set<number>())
  const submitRef = useRef<(automatic?: boolean) => Promise<void>>(async () => {})
  const lastViolationTime = useRef(0)

  useEffect(() => {
    let active = true
    submitGuard.current = false
    autoSubmitStarted.current = false
    pendingSaveCount.current = 0
    failedAnswers.current.clear()
    saveQueue.current = Promise.resolve()
    setLoading(true)
    setError('')
    setAttempt(null)

    if (!Number.isInteger(id) || id < 1) {
      setError('ID attempt tidak valid.')
      setLoading(false)
      return () => {
        active = false
      }
    }

    quizApi.student.attempt(id)
      .then(result => {
        if (active) setAttempt(result.data)
      })
      .catch(cause => {
        if (!active) return
        setError(cause instanceof ApiError && cause.status === 404
          ? 'Attempt ujian tidak ditemukan atau tidak tersedia untuk akunmu.'
          : cause instanceof Error ? cause.message : 'Attempt tidak tersedia.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [id])

  const answeredCount = useMemo(() => attempt?.questions.filter(isAnswered).length ?? 0, [attempt])
  const question = attempt?.questions[questionIndex]
  const expiresAt = attempt?.expires_at ?? null
  const expirationTime = expiresAt ? new Date(expiresAt).getTime() : null

  async function saveAnswer(target: AttemptQuestion, patch: AttemptQuestion['answer']) {
    if (!attempt || submitGuard.current) return

    setAttempt(current => current && ({
      ...current,
      questions: current.questions.map(item => item.id === target.id
        ? { ...item, answer: { ...(item.answer ?? {}), ...(patch ?? {}) } }
        : item),
    }))
    setError('')
    pendingSaveCount.current += 1
    setSaving(true)

    const request = saveQueue.current.then(async () => {
      try {
        await quizApi.student.saveAnswer(attempt.id, {
          quiz_question_id: target.id,
          selected_option_id: patch?.selected_option_id,
          boolean_answer: patch?.boolean_answer,
          text_answer: patch?.text_answer,
        })
        failedAnswers.current.delete(target.id)
      } catch (cause) {
        failedAnswers.current.add(target.id)
        throw cause
      }
    })
    saveQueue.current = request.then(() => undefined, () => undefined)

    try {
      await request
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menyimpan jawaban. Coba ubah atau pilih kembali jawaban.')
    } finally {
      pendingSaveCount.current -= 1
      if (pendingSaveCount.current === 0) setSaving(false)
    }
  }

  async function submit(automatic = false) {
    if (!attempt || submitGuard.current) return
    if (!automatic && !confirm(`Kirim ujian sekarang? ${answeredCount}/${attempt.questions.length} soal sudah dijawab.`)) return

    submitGuard.current = true
    setSubmitting(true)
    setError('')

    try {
      await saveQueue.current
      if (failedAnswers.current.size > 0) {
        throw new Error('Ada jawaban yang belum berhasil tersimpan. Periksa pesan penyimpanan lalu coba kirim lagi.')
      }
      const result = await quizApi.student.submit(attempt.id)
      navigate(`/quiz/results/${result.data.id}`, { replace: true })
    } catch (cause) {
      submitGuard.current = false
      setSubmitting(false)
      setError(cause instanceof Error ? cause.message : 'Gagal mengirim ujian.')
    }
  }

  submitRef.current = submit

  useEffect(() => {
    if (expirationTime === null) return

    function tick() {
      if (expirationTime === null) return
      const remaining = Math.max(0, Math.floor((expirationTime - Date.now()) / 1000))
      setSecondsLeft(remaining)
      if (remaining === 0 && !autoSubmitStarted.current && !submitGuard.current) {
        autoSubmitStarted.current = true
        void submitRef.current(true)
      }
    }

    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [expirationTime])

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {})
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {})
    }
  }

  useEffect(() => {
    if (!attempt || submitGuard.current || attempt.status !== 'in_progress') return

    function handleViolation(reason: string) {
      if (!attempt?.id || submitGuard.current) return
      const now = Date.now()
      if (now - lastViolationTime.current < 2500) return
      lastViolationTime.current = now

      setViolationCount(prev => {
        const next = prev + 1
        if (attempt?.id) {
          void quizApi.student.recordViolation(attempt.id, {
            type: 'tab_switch',
            reason: `${reason} (Pelanggaran ke-${next})`
          }).catch(() => {})
        }
        return next
      })
      setShowViolationWarning(true)
    }

    function onVisibilityChange() {
      if (document.hidden) {
        handleViolation('Siswa berpindah tab browser atau meminimalkan jendela ujian')
      }
    }

    function onWindowBlur() {
      handleViolation('Fokus jendela ujian hilang (beralih ke aplikasi lain)')
    }

    function onFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement))
    }

    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('blur', onWindowBlur)
    document.addEventListener('fullscreenchange', onFullscreenChange)

    return () => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('blur', onWindowBlur)
      document.removeEventListener('fullscreenchange', onFullscreenChange)
    }
  }, [attempt?.id, attempt?.status])

  if (loading) {
    return <AppShell title="Ujian berlangsung"><Card className="h-64 animate-pulse bg-slate-100" /></AppShell>
  }

  if (!attempt) {
    return (
      <AppShell title="Ujian berlangsung">
        <Card className="mx-auto max-w-2xl p-8 text-center">
          <h2 className="font-semibold">Attempt tidak dapat dibuka</h2>
          <p className="mt-2 text-sm text-slate-500">{error || 'Attempt tidak ditemukan atau sudah berakhir.'}</p>
          <Link to="/quiz"><Button className="mt-5" variant="secondary"><ArrowLeft size={15} />Kembali ke kuis</Button></Link>
        </Card>
      </AppShell>
    )
  }

  if (!question) {
    return (
      <AppShell title="Ujian berlangsung">
        <Card className="mx-auto max-w-2xl p-8 text-center">
          <h2 className="font-semibold">Soal kuis belum tersedia</h2>
          <p className="mt-2 text-sm text-slate-500">Hubungi guru sebelum melanjutkan attempt ini.</p>
        </Card>
      </AppShell>
    )
  }

  return (
    <AppShell title="Ujian berlangsung">
      <div className="mx-auto max-w-5xl">
        <div className="mb-5 flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Attempt {attempt.attempt_no}</p>
            <h2 className="truncate text-xl font-semibold">{attempt.quiz.title}</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" size="sm" onClick={toggleFullscreen}>
              {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
              <span>{isFullscreen ? 'Normal' : 'Layar Penuh'}</span>
            </Button>
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-700">
              <ShieldCheck size={14} />Pengawasan Aktif
            </span>
            {violationCount > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 animate-pulse">
                <ShieldAlert size={14} />{violationCount} Peringatan
              </span>
            )}
            <div className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold ${secondsLeft < 300 ? 'bg-red-50 text-red-700' : 'bg-slate-950 text-white'}`}>
              <Clock3 size={17} />{formatTime(secondsLeft)}
            </div>
          </div>
          <span role="status" className="text-xs text-slate-400">{saving ? 'Menyimpan jawaban...' : 'Jawaban tersimpan'}</span>
        </div>

        {error && <div role="alert" className="mb-5 flex gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertTriangle size={17} />{error}</div>}

        <div className="grid gap-5 lg:grid-cols-[1fr_240px]">
          <Card className="p-6">
            <div className="flex items-start justify-between gap-3">
              <span className="text-xs font-bold text-blue-700">SOAL {questionIndex + 1} / {attempt.questions.length}</span>
              <span className="text-xs font-semibold text-slate-400">{question.points} poin</span>
            </div>
            <p className="mt-5 text-base font-medium leading-7">{question.question}</p>
            <Answer question={question} disabled={submitting} onSave={patch => void saveAnswer(question, patch)} />
            <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
              <Button variant="secondary" disabled={questionIndex === 0 || submitting} onClick={() => setQuestionIndex(index => index - 1)}>
                <ChevronLeft size={16} />Sebelumnya
              </Button>
              {questionIndex < attempt.questions.length - 1
                ? <Button disabled={submitting} onClick={() => setQuestionIndex(index => index + 1)}>Selanjutnya<ChevronRight size={16} /></Button>
                : <Button variant="dark" disabled={submitting || saving} onClick={() => void submit()}><Send size={15} />Kirim ujian</Button>}
            </div>
          </Card>

          <Card className="h-fit p-4 lg:sticky lg:top-28">
            <p className="text-xs font-semibold text-slate-500">Navigasi soal</p>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {attempt.questions.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={`Buka soal ${index + 1}`}
                  aria-current={questionIndex === index ? 'step' : undefined}
                  disabled={submitting}
                  onClick={() => setQuestionIndex(index)}
                  className={`aspect-square rounded-lg text-xs font-semibold ${index === questionIndex ? 'bg-slate-950 text-white' : isAnswered(item) ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
                >
                  {index + 1}
                </button>
              ))}
            </div>
            <div className="mt-4 rounded-xl bg-slate-50 p-3">
              <p className="text-xs text-slate-500">Terjawab</p>
              <p className="mt-1 text-lg font-semibold">{answeredCount}/{attempt.questions.length}</p>
            </div>
            <Button variant="secondary" className="mt-3 w-full" disabled={submitting || saving} onClick={() => void submit()}>
              <CheckCircle2 size={15} />Selesai & kirim
            </Button>
          </Card>
        </div>
      </div>

      {showViolationWarning && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-red-200 text-center animate-in zoom-in-95 duration-150">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-red-100 text-red-600">
              <ShieldAlert size={28} />
            </div>
            <h3 className="mt-4 text-lg font-bold text-slate-900">Peringatan Integritas Ujian!</h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Sistem mendeteksi bahwa Anda meninggalkan jendela ujian (berpindah tab browser atau membuka aplikasi lain).
            </p>
            <div className="mt-4 rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900 text-left">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-700">Jumlah Pelanggaran:</span>
                <span className="rounded-md bg-red-600 px-2 py-0.5 font-bold text-white text-[11px]">{violationCount} kali</span>
              </div>
              <p className="mt-2 text-[11px] text-amber-700 leading-4">
                Peringatan: Seluruh riwayat perpindahan tab dan aplikasi dicatat otomatis dalam log audit pengawas ujian guru.
              </p>
            </div>
            <Button className="mt-5 w-full" variant="dark" onClick={() => setShowViolationWarning(false)}>
              Saya Mengerti, Kembali ke Ujian
            </Button>
          </div>
        </div>
      )}
    </AppShell>
  )
}

function Answer({
  question,
  disabled,
  onSave,
}: {
  question: AttemptQuestion
  disabled: boolean
  onSave: (patch: AttemptQuestion['answer']) => void
}) {
  if (question.type === 'essay') {
    return (
      <textarea
        disabled={disabled}
        className="mt-6 min-h-52 w-full rounded-2xl border border-slate-200 p-4 text-sm leading-6 outline-none focus:border-blue-400 disabled:bg-slate-50"
        value={question.answer?.text_answer ?? ''}
        onChange={event => onSave({ text_answer: event.target.value })}
        placeholder="Tulis jawaban Anda..."
      />
    )
  }

  if (question.type === 'true_false') {
    return (
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {[true, false].map(value => (
          <button
            key={String(value)}
            type="button"
            disabled={disabled}
            onClick={() => onSave({ boolean_answer: value })}
            className={`rounded-2xl border p-4 text-left text-sm font-medium disabled:opacity-60 ${question.answer?.boolean_answer === value ? 'border-blue-400 bg-blue-50 text-blue-800' : 'border-slate-200 hover:bg-slate-50'}`}
          >
            {value ? 'Benar' : 'Salah'}
          </button>
        ))}
      </div>
    )
  }

  return (
    <div className="mt-6 space-y-3">
      {question.options.map((option, index) => (
        <button
          key={option.id}
          type="button"
          disabled={disabled}
          onClick={() => onSave({ selected_option_id: option.id })}
          className={`flex w-full items-center gap-3 rounded-2xl border p-4 text-left text-sm disabled:opacity-60 ${question.answer?.selected_option_id === option.id ? 'border-blue-400 bg-blue-50 text-blue-900' : 'border-slate-200 hover:bg-slate-50'}`}
        >
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-white text-xs font-bold shadow-sm">{String.fromCharCode(65 + index)}</span>
          {option.option_text}
        </button>
      ))}
    </div>
  )
}

function isAnswered(question: AttemptQuestion) {
  return Boolean(question.answer && (
    question.answer.selected_option_id != null
    || question.answer.boolean_answer != null
    || (question.answer.text_answer ?? '').trim()
  ))
}

function formatTime(seconds: number) {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`
}
