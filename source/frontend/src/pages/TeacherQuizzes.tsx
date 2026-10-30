import { useEffect, useMemo, useState } from 'react'
import { Clock3, Eye, FileQuestion, Plus, Send, UsersRound } from 'lucide-react'
import { Link } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge, Button, Card } from '@/components/ui'
import { classroomApi, type Classroom } from '@/features/classroom/api'
import { quizApi, type Quiz } from '@/features/quiz/api'
import { fromDatetimeLocalString } from '@/lib/time'

export default function TeacherQuizzes() {
  const [items, setItems] = useState<Quiz[]>([])
  const [classes, setClasses] = useState<Classroom[]>([])
  const [loading, setLoading] = useState(true)
  const [show, setShow] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [form, setForm] = useState({
    classroom_id: 0,
    title: '',
    time_limit_minutes: 20,
    opens_at: '',
    closes_at: '',
  })

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [quizResult, classroomResult] = await Promise.all([
        quizApi.teacher.list(),
        classroomApi.teacher.list(),
      ])
      setItems(quizResult.data)
      setClasses(classroomResult.data.filter((classroom) => classroom.status === 'published'))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal memuat kuis.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  async function create() {
    if (!form.classroom_id || !form.title.trim()) return
    if (form.opens_at && form.closes_at && new Date(form.closes_at) <= new Date(form.opens_at)) {
      setError('Waktu tutup kuis harus setelah waktu buka.')
      return
    }

    setError('')
    setSaving(true)
    try {
      const result = await quizApi.teacher.create(form.classroom_id, {
        title: form.title,
        time_limit_minutes: form.time_limit_minutes,
        opens_at: fromDatetimeLocalString(form.opens_at),
        closes_at: fromDatetimeLocalString(form.closes_at),
      })
      location.href = `/teacher/quizzes/${result.data.id}`
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal membuat kuis.')
    } finally {
      setSaving(false)
    }
  }

  const reviewsNeeded = useMemo(
    () => items.reduce((total, quiz) => total + (quiz.pending_review_count ?? 0), 0),
    [items],
  )

  return (
    <AppShell title="Kuis & Ujian">
      <PageHeader
        eyebrow="Pengelolaan Penilaian"
        title="Pengelolaan Kuis dan Ujian"
        description="Susun bank soal, atur waktu dan urutan soal, lalu pantau pengerjaan dan jawaban uraian siswa."
        action={
          <Button onClick={() => setShow((visible) => !visible)}>
            <Plus size={16} />
            {show ? 'Tutup' : 'Buat soal'}
          </Button>
        }
      />

      {error && <Alert text={error} />}

      {show && (
        <Card className="mb-6 p-5">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
            <Field label="Kelas digital">
              <select
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                value={form.classroom_id}
                onChange={(event) => setForm((value) => ({ ...value, classroom_id: Number(event.target.value) }))}
              >
                <option value={0}>Pilih kelas</option>
                {classes.map((classroom) => (
                  <option key={classroom.id} value={classroom.id}>
                    {classroom.title} • {classroom.teaching_assignment?.class_group?.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Judul kuis">
              <input
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                value={form.title}
                onChange={(event) => setForm((value) => ({ ...value, title: event.target.value }))}
                placeholder="Kuis 01 — Materi pembelajaran"
              />
            </Field>
            <Field label="Batas waktu (menit)">
              <input
                type="number"
                min={1}
                max={300}
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                value={form.time_limit_minutes}
                onChange={(event) => setForm((value) => ({ ...value, time_limit_minutes: Number(event.target.value) }))}
              />
            </Field>
            <Field label="Waktu mulai (opsional)">
              <input
                type="datetime-local"
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                value={form.opens_at}
                onChange={(event) => setForm((value) => ({ ...value, opens_at: event.target.value }))}
              />
            </Field>
            <Field label="Waktu tutup (opsional)">
              <input
                type="datetime-local"
                className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm"
                value={form.closes_at}
                onChange={(event) => setForm((value) => ({ ...value, closes_at: event.target.value }))}
              />
            </Field>
          </div>
          <div className="mt-4 flex justify-end">
            <Button disabled={saving || !form.classroom_id || !form.title.trim()} onClick={create}>
              {saving ? 'Membuat...' : 'Buat soal dan lanjutkan'}
            </Button>
          </div>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat icon={<FileQuestion />} n={items.length} label="Jumlah kuis" />
        <Stat icon={<Send />} n={items.filter((quiz) => quiz.status === 'published').length} label="Dipublikasikan" />
        <Stat icon={<UsersRound />} n={items.reduce((total, quiz) => total + (quiz.attempts_count ?? 0), 0)} label="Pengerjaan siswa" />
        <Stat icon={<Clock3 />} n={reviewsNeeded} label="Uraian perlu dinilai" />
      </div>

      <div className="mt-7 grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {loading ? (
          [1, 2, 3].map((index) => <Card key={index} className="h-56 animate-pulse bg-slate-100" />)
        ) : items.map((quiz) => (
          <Card key={quiz.id} className="p-5">
            <div className="flex items-start justify-between">
              <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
                <FileQuestion size={18} />
              </div>
              <Badge tone={quiz.status === 'published' ? 'green' : 'amber'}>
                {quiz.status === 'published' ? 'Dipublikasikan' : 'Draf'}
              </Badge>
            </div>
            <h3 className="mt-5 font-semibold">{quiz.title}</h3>
            <p className="mt-1 text-xs text-slate-500">
              {quiz.classroom?.title} • {quiz.classroom?.teaching_assignment?.class_group?.name}
            </p>
            <div className="mt-5 grid grid-cols-3 gap-2">
              <Mini label="Soal" n={quiz.questions_count ?? 0} />
              <Mini label="Pengerjaan" n={quiz.attempts_count ?? 0} />
              <Mini label="Perlu dinilai" n={quiz.pending_review_count ?? 0} />
            </div>
            <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
              <Clock3 size={14} />
              {quiz.time_limit_minutes} menit • {quiz.max_attempts} kali pengerjaan
            </div>
            <Link to={`/teacher/quizzes/${quiz.id}`}>
              <Button variant="dark" className="mt-4 w-full">
                <Eye size={15} />
                Kelola kuis
              </Button>
            </Link>
          </Card>
        ))}
        {!loading && !items.length && (
          <Card className="p-8 text-center text-sm text-slate-500 md:col-span-2 xl:col-span-3">
            Belum ada kuis atau ujian.
          </Card>
        )}
      </div>
    </AppShell>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label><span className="mb-1.5 block text-[11px] font-semibold text-slate-500">{label}</span>{children}</label>
}

function Stat({ icon, n, label }: { icon: React.ReactNode; n: number; label: string }) {
  return <Card className="p-5"><div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700">{icon}</div><p className="mt-4 text-2xl font-semibold">{n}</p><p className="mt-1 text-xs text-slate-500">{label}</p></Card>
}

function Mini({ label, n }: { label: string; n: number }) {
  return <div className="rounded-xl bg-slate-50 p-2.5 text-center"><b className="block">{n}</b><span className="text-[10px] text-slate-500">{label}</span></div>
}

function Alert({ text }: { text: string }) {
  return <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{text}</div>
}
