import { useEffect, useState } from 'react'
import { ArrowLeft, CheckCircle2, Save } from 'lucide-react'
import { Link, useParams } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { Button, Card } from '@/components/ui'
import { quizApi, type TeacherAttempt } from '@/features/quiz/api'
import { ApiError } from '@/lib/api/client'
export default function TeacherQuizAttemptReview() {
  const { attemptId } = useParams()
  const [a, setA] = useState<TeacherAttempt | null>(null)
  const [rows, setRows] = useState<Record<number, { points: number | string; feedback: string }>>({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      const r = await quizApi.teacher.attempt(Number(attemptId))
      setA(r.data)
      const x: Record<number, { points: number | string; feedback: string }> = {}
      r.data.answers
        .filter((z) => z.type === 'essay')
        .forEach((z) => {
          const awarded = z.awarded_points != null ? Number(z.awarded_points) : null
          x[z.quiz_question_id] = {
            points: awarded != null && awarded > 0 ? awarded : '',
            feedback: z.teacher_feedback ?? '',
          }
        })
      setRows(x)
    } catch (e) {
      setA(null)
      setError(
        e instanceof ApiError && e.status === 404
          ? 'Pengerjaan tidak ditemukan atau Anda tidak memiliki akses.'
          : e instanceof Error
            ? e.message
            : 'Gagal memuat data pengerjaan.'
      )
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (attemptId) void load()
    else {
      setError('ID pengerjaan tidak valid.')
      setLoading(false)
    }
  }, [attemptId])

  async function grade() {
    if (!a) return
    const essays = a.answers.filter((x) => x.type === 'essay')
    if (
      essays.some((x) => {
        const raw = rows[x.quiz_question_id]?.points
        const p = raw === '' || raw === undefined ? 0 : Number(raw)
        return !Number.isFinite(p) || p < 0 || p > x.max_points
      })
    ) {
      setError('Poin uraian harus berada di antara 0 dan poin maksimum setiap soal.')
      return
    }
    setSaving(true)
    setError('')
    try {
      const answers = essays.map((x) => {
        const raw = rows[x.quiz_question_id]?.points
        const p = raw === '' || raw === undefined ? 0 : Number(raw)
        return {
          quiz_question_id: x.quiz_question_id,
          awarded_points: p,
          teacher_feedback: rows[x.quiz_question_id]?.feedback ?? '',
        }
      })
      await quizApi.teacher.grade(a.id, answers)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan nilai.')
    } finally {
      setSaving(false)
    }
  }

  if (loading)
    return (
      <AppShell title="Periksa Pengerjaan Kuis">
        <Card className="h-64 animate-pulse bg-slate-100" />
      </AppShell>
    )

  if (!a)
    return (
      <AppShell title="Periksa Pengerjaan Kuis">
        <Card className="p-6">
          <p role="alert" className="text-sm text-red-700">
            {error || 'Pengerjaan tidak ditemukan.'}
          </p>
          <Link to="/quiz" className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
            <ArrowLeft size={14} />
            Kuis & Ujian
          </Link>
        </Card>
      </AppShell>
    )

  return (
    <AppShell title="Periksa Pengerjaan Kuis">
      <Link to="/quiz" className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
        <ArrowLeft size={14} />
        Kuis & Ujian
      </Link>
      <div className="mt-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold">{a.student.name}</h2>
          <p className="mt-1 text-sm text-slate-500">
            Pengerjaan ke-{a.attempt_no} • {attemptStatus(a.status)}
          </p>
        </div>
        <div className="rounded-xl bg-slate-950 px-5 py-3 text-white">
          <p className="text-[10px] text-slate-400">Nilai sementara</p>
          <b className="text-xl">
            {a.total_score ?? a.objective_score}/{a.max_score}
          </b>
        </div>
      </div>
      {error && (
        <div role="alert" className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}
      <div className="mt-6 space-y-4">
        {a.answers.map((x, i) => (
          <Card key={x.id} className="p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold text-slate-400">
                  SOAL {i + 1} • {questionType(x.type)}
                </p>
                <p className="mt-2 text-sm font-medium leading-6">{x.question}</p>
              </div>
              <b className="whitespace-nowrap text-sm">
                {x.awarded_points ?? 0}/{x.max_points}
              </b>
            </div>
            {x.type === 'essay' ? (
              <div className="mt-4">
                <div className="rounded-xl bg-slate-50 p-4 text-sm leading-6">
                  {x.text_answer || <i className="text-slate-400">Tidak dijawab</i>}
                </div>
                <div className="mt-3 grid gap-3 md:grid-cols-[160px_1fr]">
                  <label>
                    <span className="text-[10px] font-semibold text-slate-500">POIN URAIAN</span>
                    <input
                      type="number"
                      min={0}
                      max={x.max_points}
                      placeholder="0"
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 placeholder:text-slate-300 placeholder:font-normal focus:border-blue-500 focus:outline-none"
                      value={rows[x.quiz_question_id]?.points ?? ''}
                      onFocus={(e) => e.target.select()}
                      onChange={(e) => {
                        const val = e.target.value
                        setRows((v) => ({
                          ...v,
                          [x.quiz_question_id]: {
                            ...(v[x.quiz_question_id] ?? { feedback: '' }),
                            points: val === '' ? '' : Math.max(0, Math.min(x.max_points, Number(val))),
                          },
                        }))
                      }}
                    />
                  </label>
                  <label>
                    <span className="text-[10px] font-semibold text-slate-500">MASUKAN GURU</span>
                    <input
                      className="mt-1 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm focus:border-blue-500 focus:outline-none"
                      placeholder="Masukan untuk siswa..."
                      value={rows[x.quiz_question_id]?.feedback ?? ''}
                      onChange={(e) =>
                        setRows((v) => ({
                          ...v,
                          [x.quiz_question_id]: {
                            ...(v[x.quiz_question_id] ?? { points: '' }),
                            feedback: e.target.value,
                          },
                        }))
                      }
                    />
                  </label>
                </div>
              </div>
            ) : (
              <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                <CheckCircle2
                  size={15}
                  className={x.awarded_points && x.awarded_points > 0 ? 'text-emerald-600' : 'text-slate-300'}
                />
                Dinilai otomatis oleh sistem
              </div>
            )}
          </Card>
        ))}
      </div>
      {a.answers.some((x) => x.type === 'essay') && (
        <div className="sticky bottom-4 mt-6 flex justify-end">
          <Button variant="dark" disabled={saving} onClick={grade}>
            <Save size={15} />
            {saving ? 'Menyimpan...' : 'Simpan penilaian uraian'}
          </Button>
        </div>
      )}
    </AppShell>
  )
}

function attemptStatus(status: string) {
  const labels: Record<string, string> = {
    in_progress: 'Sedang dikerjakan',
    submitted: 'Terkumpul',
    graded: 'Sudah dinilai',
    expired: 'Waktu habis',
  }
  return labels[status] ?? status
}

function questionType(type: string) {
  return type === 'essay' ? 'Uraian' : type === 'multiple_choice' ? 'Pilihan ganda' : type === 'true_false' ? 'Benar / Salah' : type
}
