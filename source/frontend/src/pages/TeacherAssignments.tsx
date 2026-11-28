import { useEffect, useMemo, useState } from 'react'
import {
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileCheck2,
  LayoutGrid,
  List,
  Plus,
  Search,
  UsersRound,
} from 'lucide-react'
import { Link } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge, Button, Card } from '@/components/ui'
import { assignmentApi, type Assignment } from '@/features/assignment/api'
import { classroomApi, type Classroom } from '@/features/classroom/api'

export default function TeacherAssignments() {
  const [items, setItems] = useState<Assignment[]>([])
  const [classes, setClasses] = useState<Classroom[]>([])
  const [loading, setLoading] = useState(true)
  const [show, setShow] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [form, setForm] = useState({ classroom_id: 0, title: '', instructions: '', due_at: '' })

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [a, b] = await Promise.all([assignmentApi.teacher.list(), classroomApi.teacher.list()])
      setItems(a.data)
      setClasses(b.data.filter(x => x.status === 'published'))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat penugasan.')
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
      await assignmentApi.teacher.create(form.classroom_id, {
        title: form.title,
        instructions: form.instructions,
        due_at: form.due_at ? new Date(form.due_at).toISOString() : null,
      })
      setShow(false)
      setForm({ classroom_id: 0, title: '', instructions: '', due_at: '' })
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal membuat tugas.')
    } finally {
      setSaving(false)
    }
  }

  const review = useMemo(() => items.reduce((n, x) => n + (x.pending_review_count ?? 0), 0), [items])

  const filteredItems = useMemo(() => {
    if (!search.trim()) return items
    const q = search.toLowerCase()
    return items.filter(
      a =>
        a.title.toLowerCase().includes(q) ||
        a.classroom?.title?.toLowerCase().includes(q) ||
        a.classroom?.teaching_assignment?.class_group?.name?.toLowerCase().includes(q)
    )
  }, [items, search])

  return (
    <AppShell title="Penugasan">
      <PageHeader
        title="Assignment Center"
        description="Buat tugas, atur deadline dan rubrik, lalu review submission siswa dari satu workspace."
        action={
          <Button onClick={() => setShow(v => !v)}>
            <Plus size={16} />
            {show ? 'Tutup' : 'Buat tugas'}
          </Button>
        }
      />

      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {show && (
        <Card className="mb-6 p-4 sm:p-5">
          <div className="grid gap-3 lg:grid-cols-2">
            <Field label="Kelas digital">
              <select
                value={form.classroom_id}
                onChange={e => setForm(v => ({ ...v, classroom_id: Number(e.target.value) }))}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs sm:text-sm"
              >
                <option value={0}>Pilih kelas</option>
                {classes.map(c => (
                  <option key={c.id} value={c.id}>
                    {c.title} • {c.teaching_assignment?.class_group?.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Judul tugas">
              <input
                value={form.title}
                onChange={e => setForm(v => ({ ...v, title: e.target.value }))}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs sm:text-sm"
                placeholder="Contoh: Tugas 01 — Exposure Triangle"
              />
            </Field>
            <Field label="Deadline">
              <input
                type="datetime-local"
                value={form.due_at}
                onChange={e => setForm(v => ({ ...v, due_at: e.target.value }))}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs sm:text-sm"
              />
            </Field>
            <Field label="Instruksi singkat">
              <input
                value={form.instructions}
                onChange={e => setForm(v => ({ ...v, instructions: e.target.value }))}
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs sm:text-sm"
                placeholder="Brief tugas..."
              />
            </Field>
          </div>
          <div className="mt-4 flex justify-end">
            <Button disabled={saving} onClick={create} className="h-9 text-xs font-semibold">
              {saving ? 'Menyimpan...' : 'Buat sebagai draft'}
            </Button>
          </div>
        </Card>
      )}

      {/* 4 Stat Cards Ramping */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Stat icon={<ClipboardList size={18} />} n={items.length} label="Total tugas" />
        <Stat icon={<CheckCircle2 size={18} />} n={items.filter(x => x.status === 'published').length} label="Published" />
        <Stat icon={<FileCheck2 size={18} />} n={review} label="Perlu direview" />
        <Stat icon={<UsersRound size={18} />} n={items.reduce((n, x) => n + (x.submissions_count ?? 0), 0)} label="Submission" />
      </div>

      {/* Toolbar: Counter, Search & Switcher (Grid / List) */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/70 pb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-slate-800">Daftar Penugasan</h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
            {filteredItems.length} Tugas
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
              placeholder="Cari tugas / kelas..."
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
          <ClipboardList className="mx-auto text-slate-300" size={30} />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            {search ? 'Tidak ada tugas yang cocok dengan pencarian' : 'Belum ada tugas'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {search ? 'Coba ubah kata kunci pencarian Anda.' : 'Buat penugasan baru untuk mulai mengumpulkan tugas siswa.'}
          </p>
        </Card>
      ) : viewMode === 'grid' ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredItems.map(a => (
            <Card
              key={a.id}
              className="flex flex-col justify-between p-3.5 sm:p-4 border border-slate-200/90 shadow-2xs hover:shadow-md transition"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600">
                    <ClipboardList size={16} />
                  </div>
                  <Badge tone={a.status === 'published' ? 'green' : 'amber'}>
                    {a.status === 'published' ? 'Published' : 'Draft'}
                  </Badge>
                </div>

                <h3 className="mt-2.5 text-sm sm:text-base font-semibold text-slate-950 line-clamp-1" title={a.title}>
                  {a.title}
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-500 truncate">
                  {a.classroom?.title} • {a.classroom?.teaching_assignment?.class_group?.name}
                </p>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 border border-slate-100">
                    <span className="text-[10px] text-slate-400 block leading-none">Submission</span>
                    <span className="text-xs font-bold font-mono text-slate-700 mt-0.5 block">
                      {a.submissions_count ?? 0}
                    </span>
                  </div>
                  <div className="rounded-lg bg-slate-50 px-2.5 py-1.5 border border-slate-100">
                    <span className="text-[10px] text-slate-400 block leading-none">Perlu review</span>
                    <span className={`text-xs font-bold font-mono mt-0.5 block ${
                      (a.pending_review_count ?? 0) > 0 ? 'text-amber-600 font-extrabold' : 'text-slate-700'
                    }`}>
                      {a.pending_review_count ?? 0}
                    </span>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                  <CalendarClock size={13} className="shrink-0 text-slate-400" />
                  <span className="truncate">{a.due_at ? formatDate(a.due_at) : 'Tanpa deadline'}</span>
                </div>
              </div>

              <Link to={`/teacher/assignments/${a.id}`} className="mt-3.5 block">
                <Button variant="dark" className="w-full h-8 text-xs font-medium">
                  <Eye size={13} className="mr-1.5" />
                  Kelola & review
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
                  <th className="px-3.5 py-3 min-w-0">Judul Tugas & Kelas</th>
                  <th className="hidden xl:table-cell px-2 py-3 w-36">Deadline</th>
                  <th className="px-1.5 py-3 text-center w-20">Submission</th>
                  <th className="px-1.5 py-3 text-center w-20">Review</th>
                  <th className="px-2 py-3 text-center w-24">Status</th>
                  <th className="px-3 py-3 text-right w-36">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredItems.map(a => (
                  <tr key={a.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-3.5 py-2.5 min-w-0 overflow-hidden">
                      <div className="flex items-center gap-2.5 min-w-0 overflow-hidden">
                        <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600">
                          <ClipboardList size={14} />
                        </div>
                        <div className="min-w-0 flex-1 overflow-hidden">
                          <p className="font-semibold text-slate-900 text-xs truncate" title={a.title}>
                            {a.title}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {a.classroom?.title} • {a.classroom?.teaching_assignment?.class_group?.name}
                          </p>
                          <p className="text-[10px] text-slate-400 truncate flex items-center gap-1 mt-0.5 xl:hidden">
                            <CalendarClock size={11} className="shrink-0" />
                            <span>{a.due_at ? formatDate(a.due_at) : 'Tanpa deadline'}</span>
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="hidden xl:table-cell px-2 py-2.5 text-slate-500 truncate">
                      <div className="flex items-center gap-1.5 text-[11px]">
                        <CalendarClock size={12} className="shrink-0 text-slate-400" />
                        <span className="truncate">{a.due_at ? formatDate(a.due_at) : 'Tanpa deadline'}</span>
                      </div>
                    </td>
                    <td className="px-1.5 py-2.5 text-center font-mono font-semibold text-slate-700">
                      {a.submissions_count ?? 0}
                    </td>
                    <td className="px-1.5 py-2.5 text-center font-mono font-semibold">
                      <span className={(a.pending_review_count ?? 0) > 0 ? 'text-amber-600 font-bold' : 'text-slate-700'}>
                        {a.pending_review_count ?? 0}
                      </span>
                    </td>
                    <td className="px-2 py-2.5 text-center">
                      <Badge tone={a.status === 'published' ? 'green' : 'amber'}>
                        {a.status === 'published' ? 'Published' : 'Draft'}
                      </Badge>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap w-36">
                      <Link to={`/teacher/assignments/${a.id}`}>
                        <Button size="sm" variant="dark" className="h-7 text-xs px-2.5 inline-flex items-center">
                          <Eye size={12} className="mr-1 shrink-0" />
                          Kelola & review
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

function formatDate(v: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(v))
}
