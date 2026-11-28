import { useEffect, useMemo, useState } from 'react'
import { BookOpen, CheckCircle2, Clock3, Layers3, LayoutGrid, List, Plus, Search, UsersRound } from 'lucide-react'
import { Link } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge, Button, Card } from '@/components/ui'
import { classroomApi, type AssignmentMeta, type Classroom } from '@/features/classroom/api'

export default function TeacherClassrooms() {
  const [items, setItems] = useState<Classroom[]>([])
  const [meta, setMeta] = useState<AssignmentMeta[]>([])
  const [loading, setLoading] = useState(true)
  const [showCreate, setShowCreate] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const [form, setForm] = useState({ teaching_assignment_id: 0, title: '', description: '' })

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [a, b] = await Promise.all([classroomApi.teacher.list(), classroomApi.teacher.meta()])
      setItems(a.data)
      setMeta(b.data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat kelas digital.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [])

  const available = useMemo(() => meta.filter(x => !x.classroom), [meta])

  const filteredItems = useMemo(() => {
    if (!search.trim()) return items
    const q = search.toLowerCase()
    return items.filter(c =>
      c.title.toLowerCase().includes(q) ||
      (c.code?.toLowerCase().includes(q)) ||
      (c.teaching_assignment?.subject?.name?.toLowerCase().includes(q)) ||
      (c.teaching_assignment?.class_group?.name?.toLowerCase().includes(q))
    )
  }, [items, search])

  async function create() {
    if (!form.teaching_assignment_id || !form.title.trim()) return
    setSaving(true)
    setError('')
    try {
      await classroomApi.teacher.create(form)
      setShowCreate(false)
      setForm({ teaching_assignment_id: 0, title: '', description: '' })
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal membuat kelas.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppShell title="Kelas Digital">
      <PageHeader
        title="Kelola ruang belajar"
        description="Bangun struktur materi, publish konten, dan siapkan pengalaman belajar siswa dari satu workspace."
        action={
          <Button onClick={() => setShowCreate(v => !v)}>
            <Plus size={16} />
            {showCreate ? 'Tutup' : 'Buat kelas digital'}
          </Button>
        }
      />

      {error && (
        <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {showCreate && (
        <Card className="mb-6 p-4 sm:p-5">
          <div className="grid gap-3 lg:grid-cols-[1fr_1fr_1.4fr_auto] lg:items-end">
            <Field label="Penugasan">
              <select
                value={form.teaching_assignment_id}
                onChange={e => {
                  const id = Number(e.target.value)
                  const a = meta.find(x => x.id === id)
                  setForm(v => ({ ...v, teaching_assignment_id: id, title: a?.subject?.name ?? v.title }))
                }}
                className="focus-ring h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs sm:text-sm"
              >
                <option value={0}>Pilih penugasan</option>
                {available.map(a => (
                  <option key={a.id} value={a.id}>
                    {a.subject?.name} • {a.class_group?.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Nama kelas">
              <input
                value={form.title}
                onChange={e => setForm(v => ({ ...v, title: e.target.value }))}
                className="focus-ring h-10 w-full rounded-xl border border-slate-200 px-3 text-xs sm:text-sm"
                placeholder="Contoh: Fotografi Digital"
              />
            </Field>
            <Field label="Deskripsi">
              <input
                value={form.description}
                onChange={e => setForm(v => ({ ...v, description: e.target.value }))}
                className="focus-ring h-10 w-full rounded-xl border border-slate-200 px-3 text-xs sm:text-sm"
                placeholder="Ringkasan kelas..."
              />
            </Field>
            <Button disabled={saving || !available.length} onClick={create} className="h-10 text-xs font-semibold">
              {saving ? 'Menyimpan...' : 'Buat kelas'}
            </Button>
          </div>
          {!available.length && (
            <p className="mt-2.5 text-xs text-amber-700">Semua penugasan mengajar sudah memiliki kelas digital.</p>
          )}
        </Card>
      )}

      {/* 4 Stat Cards Ringkas */}
      <div className="grid gap-3 grid-cols-2 lg:grid-cols-4">
        <Stat icon={<BookOpen size={18} />} value={String(items.length)} label="Kelas digital" />
        <Stat icon={<CheckCircle2 size={18} />} value={String(items.filter(x => x.status === 'published').length)} label="Sudah publish" />
        <Stat icon={<Layers3 size={18} />} value={String(items.reduce((n, x) => n + (x.materials_count ?? 0), 0))} label="Total materi" />
        <Stat icon={<UsersRound size={18} />} value={String(meta.length)} label="Penugasan aktif" />
      </div>

      {/* Toolbar: Counter, Search & View Switcher (Grid / List) */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/70 pb-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-bold text-slate-800">Daftar Ruang Belajar</h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
            {filteredItems.length} Kelas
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
              placeholder="Cari kelas / rombel..."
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
            <Card key={i} className="h-52 animate-pulse bg-slate-100/80 border-slate-200/60" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <Card className="mt-6 border-dashed p-8 text-center shadow-none">
          <BookOpen className="mx-auto text-slate-300" size={30} />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            {search ? 'Tidak ada kelas yang cocok dengan pencarian' : 'Belum ada kelas digital'}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {search ? 'Coba ubah kata kunci pencarian Anda.' : 'Buat kelas dari penugasan mengajar yang sudah disiapkan.'}
          </p>
        </Card>
      ) : viewMode === 'grid' ? (
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {filteredItems.map(c => (
            <Card
              key={c.id}
              className="flex flex-col overflow-hidden p-0 border border-slate-200/90 shadow-2xs hover:shadow-md transition"
            >
              {/* Header Dark Navy yang Kompak */}
              <div className="bg-[#0D1B36] p-3.5 sm:p-4 text-white">
                <div className="flex items-start justify-between gap-2">
                  <span className="rounded bg-white/10 px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider text-blue-200">
                    {c.code || c.teaching_assignment?.subject?.code || 'KELAS'}
                  </span>
                  <Badge tone={c.status === 'published' ? 'green' : 'amber'}>
                    {c.status === 'published' ? 'Published' : 'Draft'}
                  </Badge>
                </div>
                <h3 className="mt-2 text-sm sm:text-base font-semibold tracking-tight text-white line-clamp-1" title={c.title}>
                  {c.title}
                </h3>
                <p className="mt-0.5 text-[11px] text-slate-300 truncate">
                  {c.teaching_assignment?.class_group?.name} • {c.teaching_assignment?.semester?.name}
                </p>
              </div>

              {/* Body Card yang Ramping & Proporsional */}
              <div className="flex flex-1 flex-col justify-between p-3.5 sm:p-4">
                <p className="text-xs text-slate-500 line-clamp-2 min-h-[32px] leading-relaxed">
                  {c.description || 'Belum ada deskripsi kelas.'}
                </p>

                <div>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 border border-slate-100">
                      <Layers3 size={13} className="text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[10px] text-slate-400 block leading-none">Chapter</span>
                        <span className="text-xs font-bold font-mono text-slate-700">{c.sections_count ?? 0}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 rounded-lg bg-slate-50 px-2.5 py-1.5 border border-slate-100">
                      <Clock3 size={13} className="text-slate-400 shrink-0" />
                      <div className="min-w-0">
                        <span className="text-[10px] text-slate-400 block leading-none">Materi</span>
                        <span className="text-xs font-bold font-mono text-slate-700">{c.materials_count ?? 0}</span>
                      </div>
                    </div>
                  </div>

                  <Link to={`/teacher/classrooms/${c.id}`} className="mt-3 block">
                    <Button className="w-full h-8 text-xs font-medium" variant="dark">
                      Kelola kelas
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        /* Format List / Tabel yang Bersih & Responsif */
        <Card className="mt-4 overflow-hidden border border-slate-200/90 shadow-2xs p-0">
          <div className="overflow-x-auto">
            <table className="w-full table-fixed text-xs sm:text-sm">
              <thead className="bg-slate-50/90 border-b border-slate-100 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-3.5 py-3 min-w-0">Kelas & Rombel</th>
                  <th className="hidden xl:table-cell px-3.5 py-3 w-48">Deskripsi</th>
                  <th className="px-2 py-3 text-center w-16">Chapter</th>
                  <th className="px-2 py-3 text-center w-16">Materi</th>
                  <th className="px-2.5 py-3 text-center w-24">Status</th>
                  <th className="px-3.5 py-3 text-right w-28">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredItems.map(c => (
                  <tr key={c.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-3.5 py-2.5 min-w-0">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600 font-mono text-[10px] font-bold">
                          {(c.code || c.teaching_assignment?.subject?.code || 'CL').slice(0, 3)}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-slate-900 text-xs truncate" title={c.title}>
                            {c.title}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {c.teaching_assignment?.class_group?.name} • {c.teaching_assignment?.semester?.name}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="hidden xl:table-cell px-3.5 py-2.5 text-slate-500 truncate">
                      {c.description || '—'}
                    </td>
                    <td className="px-2 py-2.5 text-center font-mono font-semibold text-slate-700">
                      {c.sections_count ?? 0}
                    </td>
                    <td className="px-2 py-2.5 text-center font-mono font-semibold text-slate-700">
                      {c.materials_count ?? 0}
                    </td>
                    <td className="px-2.5 py-2.5 text-center">
                      <Badge tone={c.status === 'published' ? 'green' : 'amber'}>
                        {c.status === 'published' ? 'Published' : 'Draft'}
                      </Badge>
                    </td>
                    <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                      <Link to={`/teacher/classrooms/${c.id}`}>
                        <Button size="sm" variant="dark" className="h-7 text-xs px-2.5">
                          Kelola kelas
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

function Stat({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <Card className="p-3.5 border border-slate-200/90 shadow-2xs hover:border-slate-300 transition">
      <div className="flex items-center gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600 shadow-2xs">
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-xl font-bold font-mono tracking-tight text-slate-900 leading-none">{value}</p>
          <p className="text-xs font-semibold text-slate-700 truncate mt-1">{label}</p>
        </div>
      </div>
    </Card>
  )
}
