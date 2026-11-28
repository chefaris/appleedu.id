import { useEffect, useMemo, useState } from 'react'
import {
  Clock3,
  Eye,
  FileQuestion,
  LayoutGrid,
  List,
  Plus,
  Search,
  Send,
  UsersRound,
} from 'lucide-react'
import { Link } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge, Button, Card } from '@/components/ui'
import { classroomApi, type Classroom } from '@/features/classroom/api'
import { quizApi, type Quiz } from '@/features/quiz/api'

export default function TeacherQuizzes() {
  const [items, setItems] = useState<Quiz[]>([])
  const [classes, setClasses] = useState<Classroom[]>([])
  const [loading, setLoading] = useState(true)
  const [show, setShow] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [form, setForm] = useState({ classroom_id: 0, title: '', time_limit_minutes: 20, closes_at: '' })

  async function load() {
    setLoading(true)
    try {
      const [a, b] = await Promise.all([quizApi.teacher.list(), classroomApi.teacher.list()])
      setItems(a.data)
      setClasses(b.data.filter(c => c.status === 'published'))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat quiz.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  async function create() {
    if (!form.classroom_id || !form.title.trim()) return
    setSaving(true)
    try {
      const r = await quizApi.teacher.create(form.classroom_id, {
        title: form.title,
        time_limit_minutes: form.time_limit_minutes,
        closes_at: form.closes_at ? new Date(form.closes_at).toISOString() : null,
      })
      location.href = `/teacher/quizzes/${r.data.id}`
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal membuat quiz.')
    } finally {
      setSaving(false)
    }
  }

  const review = useMemo(() => items.reduce((n, q) => n + (q.pending_review_count ?? 0), 0), [items])

  const filteredItems = useMemo(() => {
    if (!search.trim()) return items
    const q = search.toLowerCase()
    return items.filter(
      item =>
        item.title.toLowerCase().includes(q) ||
        item.classroom?.title?.toLowerCase().includes(q) ||
        item.classroom?.teaching_assignment?.class_group?.name?.toLowerCase().includes(q)
    )
  }, [items, search])

  return (
    <AppShell title="Quiz & Ujian">
      <PageHeader
        title="Quiz & Exam Center"
        description="Bangun bank soal, atur timer dan randomisasi, lalu monitor attempt dan penilaian essay."
        action={
          <Button onClick={() => setShow(v => !v)}>
            <Plus size={16} />
            {show ? 'Tutup' : 'Buat quiz'}
          </Button>
        }
      />

      {error && <Alert text={error} />}

      {show && (
        <Card className="mb-6 p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            <Field label="Kelas digital">
              <select
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs sm:text-sm"
                value={form.classroom_id}
                onChange={e => setForm(v => ({ ...v, classroom_id: Number(e.target.value) }))}
              >
                <option value={0}>Pilih kelas</option>
                {classes.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.title} • {c.teaching_assignment?.class_group?.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Judul quiz">
              <input
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs sm:text-sm"
                value={form.title}
                onChange={e => setForm(v => ({ ...v, title: e.target.value }))}
                placeholder="Quiz 01 — Exposure Triangle"
              />
            </Field>
            <Field label="Timer (menit)">
              <input
                type="number"
                min={1}
                max={300}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs sm:text-sm"
                value={form.time_limit_minutes}
                onChange={e => setForm(v => ({ ...v, time_limit_minutes: Number(e.target.value) }))}
              />
            </Field>
            <Field label="Tutup pada">
              <input
                type="datetime-local"
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs sm:text-sm"
                value={form.closes_at}
                onChange={e => setForm(v => ({ ...v, closes_at: e.target.value }))}
              />
            </Field>
          </div>
          <div className="mt-4 flex justify-end">
            <Button disabled={saving} onClick={create} className="h-9 text-xs font-semibold">
              {saving ? 'Membuat...' : 'Buat draft & lanjut'}
            </Button>
          </div>
        </Card>
      )}

      {/* 4 Stat Cards Ramping */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Stat icon={<FileQuestion size={18} />} n={items.length} label="Total quiz" />
        <Stat icon={<Send size={18} />} n={items.filter(q => q.status === 'published').length} label="Published" />
        <Stat icon={<UsersRound size={18} />} n={items.reduce((n, q) => n + (q.attempts_count ?? 0), 0)} label="Attempt" />
        <Stat icon={<Clock3 size={18} />} n={review} label="Essay perlu review" />
      </div>

      {/* Toolbar: Counter, Search & Switcher (Grid / List) */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/70 pb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-slate-800">Daftar Quiz & Ujian</h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
            {filteredItems.length} Quiz
          </span>
        </div>

        <div className="flex items-center gap-2.5 self-end sm:self-auto">
          {/* Quick Search */}
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Cari quiz / kelas..."
              className="h-8.5 w-40 sm:w-56 rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-700 outline-none focus:border-blue-500 transition"
            />
          </div>

          {/* Toggle View: Grid / List */}
          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                viewMode === 'grid'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
              title="Tampilan Grid"
            >
              <LayoutGrid size={13} />
              <span>Grid</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                viewMode === 'list'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
              title="Tampilan List / Tabel"
            >
              <List size={13} />
              <span>List</span>
            </button>
          </div>
        </div>
      </div>

      {/* Content Rendering: Grid vs List */}
      {loading ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {[1, 2, 3, 4].map(i => (
            <Card key={i} className="h-48 animate-pulse bg-slate-100/80 border-slate-200/60" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <Card className="mt-6 border-dashed p-8 text-center shadow-none">
          <FileQuestion className="mx-auto text-slate-300" size={30} />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            {search ? 'Tidak ada quiz yang cocok dengan pencarian' : 'Belum ada quiz & ujian'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {search ? 'Coba ubah kata kunci pencarian Anda.' : 'Buat quiz baru untuk evaluasi pembelajaran siswa.'}
          </p>
        </Card>
      ) : viewMode === 'grid' ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredItems.map(q => (
            <Card
              key={q.id}
              className="flex flex-col justify-between p-3.5 sm:p-4 border border-slate-200/90 shadow-2xs hover:shadow-md transition"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600">
                    <FileQuestion size={16} />
                  </div>
                  <Badge tone={q.status === 'published' ? 'green' : 'amber'}>
                    {q.status === 'published' ? 'Published' : 'Draft'}
                  </Badge>
                </div>

                <h3 className="mt-2.5 text-sm sm:text-base font-semibold text-slate-950 line-clamp-1" title={q.title}>
                  {q.title}
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                  {q.classroom?.title} • {q.classroom?.teaching_assignment?.class_group?.name}
                </p>

                <div className="mt-3 grid grid-cols-3 gap-1.5">
                  <div className="rounded-lg bg-slate-50 p-1.5 text-center border border-slate-100">
                    <b className="block text-xs font-mono font-bold text-slate-700">{q.questions_count ?? 0}</b>
                    <span className="text-[10px] text-slate-400 block">Soal</span>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-1.5 text-center border border-slate-100">
                    <b className="block text-xs font-mono font-bold text-slate-700">{q.attempts_count ?? 0}</b>
                    <span className="text-[10px] text-slate-400 block">Attempt</span>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-1.5 text-center border border-slate-100">
                    <b
                      className={`block text-xs font-mono font-bold ${
                        (q.pending_review_count ?? 0) > 0 ? 'text-amber-600 font-extrabold' : 'text-slate-700'
                      }`}
                    >
                      {q.pending_review_count ?? 0}
                    </b>
                    <span className="text-[10px] text-slate-400 block">Review</span>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                  <Clock3 size={13} className="shrink-0 text-slate-400" />
                  <span className="truncate">
                    {q.time_limit_minutes} menit • {q.max_attempts} attempt
                  </span>
                </div>
              </div>

              <Link to={`/teacher/quizzes/${q.id}`} className="mt-3.5 block">
                <Button variant="dark" className="w-full h-8 text-xs font-medium">
                  <Eye size={13} className="mr-1.5" />
                  Kelola quiz
                </Button>
              </Link>
            </Card>
          ))}
        </div>
      ) : (
        /* Format List / Tabel yang Bersih & Responsif */
        <Card className="mt-4 overflow-hidden border border-slate-200/90 shadow-2xs p-0">
          <div className="overflow-x-auto">
            <table className="w-full table-fixed text-xs">
              <thead className="bg-slate-50/90 border-b border-slate-100 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3.5 py-3 min-w-0">Judul Quiz & Kelas</th>
                  <th className="hidden xl:table-cell px-2 py-3 w-36">Durasi & Attempt</th>
                  <th className="px-1 py-3 text-center w-14">Soal</th>
                  <th className="px-1 py-3 text-center w-14">Attempt</th>
                  <th className="px-1 py-3 text-center w-14">Review</th>
                  <th className="px-1.5 py-3 text-center w-20">Status</th>
                  <th className="px-2.5 py-3 text-right w-36">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredItems.map(q => (
                  <tr key={q.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-3.5 py-2.5 min-w-0 overflow-hidden">
                      <div className="flex items-center gap-2.5 min-w-0 overflow-hidden">
                        <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600">
                          <FileQuestion size={14} />
                        </div>
                        <div className="min-w-0 flex-1 overflow-hidden">
                          <p className="font-semibold text-slate-900 text-xs truncate" title={q.title}>
                            {q.title}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {q.classroom?.title} • {q.classroom?.teaching_assignment?.class_group?.name}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate flex items-center gap-1 mt-0.5 xl:hidden">
                            <Clock3 size={11} className="shrink-0" />
                            <span>
                              {q.time_limit_minutes} mnt • {q.max_attempts}x
                            </span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="hidden xl:table-cell px-2 py-2.5 text-slate-500 truncate">
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <Clock3 size={12} className="shrink-0 text-slate-400" />
                        <span className="truncate">
                          {q.time_limit_minutes} menit • {q.max_attempts} attempt
                        </span>
                      </div>
                    </td>
                    <td className="px-1 py-2.5 text-center font-mono font-semibold text-slate-700">
                      {q.questions_count ?? 0}
                    </td>
                    <td className="px-1 py-2.5 text-center font-mono font-semibold text-slate-700">
                      {q.attempts_count ?? 0}
                    </td>
                    <td className="px-1 py-2.5 text-center font-mono font-semibold">
                      <span className={(q.pending_review_count ?? 0) > 0 ? 'text-amber-600 font-bold' : 'text-slate-700'}>
                        {q.pending_review_count ?? 0}
                      </span>
                    </td>
                    <td className="px-1.5 py-2.5 text-center">
                      <Badge tone={q.status === 'published' ? 'green' : 'amber'}>
                        {q.status === 'published' ? 'Published' : 'Draft'}
                      </Badge>
                    </td>
                    <td className="px-2.5 py-2.5 text-right whitespace-nowrap w-36">
                      <Link to={`/teacher/quizzes/${q.id}`}>
                        <Button size="sm" variant="dark" className="h-7 text-xs px-2.5 inline-flex items-center">
                          <Eye size={12} className="mr-1 shrink-0" />
                          Kelola quiz
                        </Button>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </AppShell>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label>
      <span className="mb-1.5 block text-[11px] font-semibold text-slate-500">{label}</span>
      {children}
    </label>
  )
}

function Stat({ icon, n, label }: { icon: React.ReactNode; n: number; label: string }) {
  return (
    <Card className="p-3.5 border border-slate-200/90 shadow-2xs hover:border-slate-300 transition">
      <div className="flex items-center gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600 shadow-2xs">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xl font-bold font-mono tracking-tight text-slate-900 leading-none">{n}</p>
          <p className="text-xs font-semibold text-slate-700 truncate mt-1">{label}</p>
        </div>
      </div>
    </Card>
  )
}

function Alert({ text }: { text: string }) {
  return (
    <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      {errorText(text)}
    </div>
  )
}

function errorText(t: string) {
  return t
}
