import { useEffect, useMemo, useState } from 'react'
import {
  BookOpen,
  Megaphone,
  MessageCircle,
  MessageSquareShare,
  Pin,
  Send,
  Trash2,
} from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import { Badge, Button, Card } from '@/components/ui'
import { apiRequest, ApiError, ensureCsrfCookie } from '@/lib/api/client'
import { useAuth } from '@/features/auth/AuthContext'
import { WhatsAppBroadcastPanel } from '@/features/whatsapp/WhatsAppBroadcastPanel'

type Classroom = {
  id: number
  title: string
  teaching_assignment?: {
    subject?: { name: string }
    class_group?: { id: number; name: string }
  }
}
type Announcement = {
  id: number
  title: string
  body: string
  status: string
  is_pinned: boolean
  published_at?: string | null
  author?: { name: string }
}
type Post = {
  id: number
  body: string
  created_at: string
  user?: { name: string; role: string }
  replies?: Post[]
}
type Data<T> = { data: T }

export default function Communications() {
  const { user } = useAuth()
  const teacher = user?.role === 'teacher'
  const isStaff = user?.role === 'teacher' || user?.role === 'admin'
  const [classes, setClasses] = useState<Classroom[]>([])
  const [classroomId, setClassroomId] = useState<number | undefined>()
  const [ann, setAnn] = useState<Announcement[]>([])
  const [posts, setPosts] = useState<Post[]>([])
  const [tab, setTab] = useState<'announcements' | 'discussion' | 'whatsapp'>('whatsapp')
  const [loading, setLoading] = useState(false)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [postBody, setPostBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const prefix = teacher ? '/teacher/communications' : '/student/communications'
  const selected = useMemo(() => classes.find((c) => c.id === classroomId), [classes, classroomId])

  useEffect(() => {
    let active = true
    setError('')
    apiRequest<Data<Classroom[]>>(`${prefix}/classrooms`)
      .then((r) => {
        if (!active) return
        setClasses(r.data)
        setClassroomId(r.data[0]?.id)
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : 'Gagal memuat daftar kelas.')
      })
    return () => {
      active = false
    }
  }, [prefix])

  useEffect(() => {
    if (!classroomId) {
      setAnn([])
      setPosts([])
      setLoading(false)
      return
    }
    let active = true
    setLoading(true)
    setError('')
    setAnn([])
    setPosts([])
    Promise.all([
      apiRequest<Data<Announcement[]>>(`${prefix}/classrooms/${classroomId}/announcements`),
      apiRequest<Data<Post[]>>(`${prefix}/classrooms/${classroomId}/discussion`),
    ])
      .then(([a, p]) => {
        if (active) {
          setAnn(a.data)
          setPosts(p.data)
        }
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : 'Gagal memuat komunikasi kelas.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [classroomId, prefix])

  async function refresh() {
    if (!classroomId) return
    const [a, p] = await Promise.all([
      apiRequest<Data<Announcement[]>>(`${prefix}/classrooms/${classroomId}/announcements`),
      apiRequest<Data<Post[]>>(`${prefix}/classrooms/${classroomId}/discussion`),
    ])
    setAnn(a.data)
    setPosts(p.data)
  }

  async function createAnnouncement(publish: boolean) {
    if (!teacher || !classroomId || !title.trim() || !body.trim()) return
    setBusy(true)
    setError('')
    try {
      await ensureCsrfCookie()
      await apiRequest(`${prefix}/classrooms/${classroomId}/announcements`, {
        method: 'POST',
        body: JSON.stringify({ title, body, is_pinned: false, publish }),
      })
      setTitle('')
      setBody('')
      await refresh()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal menyimpan pengumuman')
    } finally {
      setBusy(false)
    }
  }

  async function publish(id: number, published: boolean) {
    setBusy(true)
    setError('')
    try {
      await ensureCsrfCookie()
      await apiRequest(`${prefix}/announcements/${id}/publish`, {
        method: 'POST',
        body: JSON.stringify({ published }),
      })
      await refresh()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal mengubah status pengumuman')
    } finally {
      setBusy(false)
    }
  }

  async function remove(id: number) {
    if (!confirm('Hapus pengumuman ini?')) return
    setBusy(true)
    setError('')
    try {
      await ensureCsrfCookie()
      await apiRequest(`${prefix}/announcements/${id}`, { method: 'DELETE' })
      await refresh()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal menghapus pengumuman')
    } finally {
      setBusy(false)
    }
  }

  async function sendPost() {
    if (!classroomId || !postBody.trim()) return
    setBusy(true)
    setError('')
    try {
      await ensureCsrfCookie()
      await apiRequest(`${prefix}/classrooms/${classroomId}/discussion`, {
        method: 'POST',
        body: JSON.stringify({ body: postBody }),
      })
      setPostBody('')
      await refresh()
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal mengirim diskusi')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AppShell title="Komunikasi">
      {/* Header Utama & Pemilih Kelas */}
      <div className="mb-3.5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/80 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Komunikasi & Siaran Kelas</h1>
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[11px] font-bold text-blue-700 border border-blue-100">
              {classes.length} Kelas
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Pusat pengumuman materi, forum interaktif, dan notifikasi resmi WhatsApp ke orang tua murid.
          </p>
        </div>

        {/* Pemilih Kelas Pintar di Baris Atas */}
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-600 shrink-0">Pilih Kelas:</label>
          <div className="relative min-w-[240px] sm:min-w-[280px]">
            <select
              value={classroomId || 0}
              onChange={(e) => setClassroomId(Number(e.target.value))}
              className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 pr-8 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 shadow-2xs transition truncate"
            >
              {classes.map((c) => {
                const groupName = c.teaching_assignment?.class_group?.name
                const label = groupName && !c.title.includes(groupName) ? `${c.title} • ${groupName}` : c.title
                return (
                  <option key={c.id} value={c.id}>
                    {label}
                  </option>
                )
              })}
            </select>
          </div>
        </div>
      </div>

      {/* Segmented Channel Navigation Tabs */}
      <div className="mb-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-0.5 shadow-2xs">
          <button
            onClick={() => setTab('whatsapp')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'whatsapp'
                ? 'bg-emerald-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <MessageSquareShare size={14} className={tab === 'whatsapp' ? 'text-white' : 'text-emerald-600'} />
            <span>Siaran WhatsApp</span>
          </button>

          <button
            onClick={() => setTab('announcements')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'announcements'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Megaphone size={14} />
            <span>Pengumuman</span>
            {ann.length > 0 && (
              <span className="ml-1 rounded-full bg-slate-800 px-1.5 py-0.2 text-[10px] font-bold text-slate-200">
                {ann.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setTab('discussion')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              tab === 'discussion'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <MessageCircle size={14} />
            <span>Diskusi Kelas</span>
            {posts.length > 0 && (
              <span className="ml-1 rounded-full bg-slate-800 px-1.5 py-0.2 text-[10px] font-bold text-slate-200">
                {posts.length}
              </span>
            )}
          </button>
        </div>

        {/* Current Active Class Badge */}
        <div className="hidden sm:flex items-center gap-2">
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
            Rombel Aktif: <b className="text-slate-900">{selected?.teaching_assignment?.class_group?.name || '—'}</b>
          </span>
        </div>
      </div>

      {error && (
        <div className="mb-3 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Main Full-Width Workspace Pane */}
      {tab === 'whatsapp' ? (
        <WhatsAppBroadcastPanel initialClassGroupId={selected?.teaching_assignment?.class_group?.id} />
      ) : tab === 'announcements' ? (
        <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr] items-start">
          {/* Left: Form Buat Pengumuman */}
          {teacher && (
            <Card className="p-4 border border-slate-200/90 shadow-2xs">
              <div className="mb-2.5 flex items-center gap-1.5 text-xs font-bold text-slate-800">
                <Megaphone size={15} className="text-blue-600" />
                <span>Buat Pengumuman Baru</span>
              </div>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Judul pengumuman..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs outline-none focus:border-blue-500 h-9"
              />
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Tulis informasi pengumuman untuk siswa..."
                rows={4}
                className="mt-2.5 w-full resize-none rounded-xl border border-slate-200 p-2.5 text-xs outline-none focus:border-blue-500"
              />
              <div className="mt-3 flex justify-end gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={busy || !title.trim() || !body.trim() || !classroomId}
                  onClick={() => createAnnouncement(false)}
                  className="h-8 text-xs"
                >
                  Simpan Draft
                </Button>
                <Button
                  size="sm"
                  disabled={busy || !title.trim() || !body.trim() || !classroomId}
                  onClick={() => createAnnouncement(true)}
                  className="h-8 text-xs font-semibold"
                >
                  Publikasikan
                </Button>
              </div>
            </Card>
          )}

          {/* Right: Feed Pengumuman */}
          <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
            {ann.map((a) => (
              <Card key={a.id} className="p-3.5 border border-slate-200/90 shadow-2xs">
                <div className="flex items-start gap-2.5">
                  <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700">
                    <Megaphone size={15} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold text-slate-950 text-xs">{a.title}</h3>
                      {a.is_pinned && <Pin size={12} className="text-amber-500" />}
                      <span
                        className={`rounded-full px-1.5 py-0.5 text-[9px] font-bold ${
                          a.status === 'published'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {a.status === 'published' ? 'PUBLISHED' : 'DRAFT'}
                      </span>
                    </div>
                    <p className="mt-1.5 whitespace-pre-wrap text-xs leading-5 text-slate-600">{a.body}</p>
                    <p className="mt-2 text-[10px] text-slate-400">{a.author?.name}</p>
                    {teacher && (
                      <div className="mt-2 flex gap-1.5">
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={busy}
                          onClick={() => publish(a.id, a.status !== 'published')}
                          className="h-6.5 text-[11px] px-2"
                        >
                          {a.status === 'published' ? 'Tarik Publikasi' : 'Publish'}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy}
                          className="text-red-600 h-6.5 text-[11px] px-2"
                          onClick={() => remove(a.id)}
                        >
                          <Trash2 size={12} className="mr-1" /> Hapus
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </Card>
            ))}
            {!ann.length && (
              <Card className="p-8 text-center text-xs text-slate-500 border-dashed shadow-none">
                <Megaphone className="mx-auto text-slate-300 mb-2" size={24} />
                <p className="font-semibold text-slate-700">
                  {loading ? 'Memuat pengumuman...' : error ? 'Pengumuman belum dapat dimuat.' : 'Belum ada pengumuman.'}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Buat pengumuman baru untuk dibagikan kepada siswa di kelas ini.
                </p>
              </Card>
            )}
          </div>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_1.3fr] items-start">
          {/* Left: Input Diskusi */}
          <Card className="p-4 border border-slate-200/90 shadow-2xs">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-bold text-slate-800">
              <MessageCircle size={15} className="text-blue-600" />
              <span>Mulai Diskusi Kelas</span>
            </div>
            <textarea
              value={postBody}
              onChange={(e) => setPostBody(e.target.value)}
              rows={4}
              placeholder="Tulis pertanyaan, topik bahasan, atau materi diskusi..."
              className="w-full resize-none rounded-xl border border-slate-200 p-2.5 text-xs outline-none focus:border-blue-500"
            />
            <div className="mt-2.5 flex justify-end">
              <Button
                size="sm"
                disabled={busy || !postBody.trim()}
                onClick={sendPost}
                className="h-8 text-xs font-semibold px-3"
              >
                <Send size={12} className="mr-1" /> Kirim Diskusi
              </Button>
            </div>
          </Card>

          {/* Right: Feed Diskusi */}
          <div className="space-y-2.5 max-h-[440px] overflow-y-auto pr-1">
            {posts.map((p) => (
              <Card key={p.id} className="p-3.5 border border-slate-200/90 shadow-2xs">
                <div className="flex gap-2.5">
                  <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-slate-950 text-[10px] font-bold text-white">
                    {p.user?.name?.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <b className="text-xs text-slate-900">{p.user?.name}</b>
                      <span className="text-[10px] uppercase text-slate-400">{p.user?.role}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap text-xs leading-5 text-slate-600">{p.body}</p>
                    {p.replies?.map((r) => (
                      <div key={r.id} className="mt-2 rounded-lg bg-slate-50 p-2 border border-slate-100">
                        <b className="text-[11px] text-slate-800">{r.user?.name}</b>
                        <p className="mt-0.5 text-xs text-slate-600">{r.body}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </Card>
            ))}
            {!posts.length && (
              <Card className="p-8 text-center text-xs text-slate-500 border-dashed shadow-none">
                <MessageCircle className="mx-auto text-slate-300 mb-2" size={24} />
                <p className="font-semibold text-slate-700">
                  {loading ? 'Memuat diskusi...' : error ? 'Diskusi belum dapat dimuat.' : 'Belum ada diskusi untuk kelas ini.'}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Mulai percakapan atau pertanyaan pertama untuk kelas ini.
                </p>
              </Card>
            )}
          </div>
        </div>
      )}
    </AppShell>
  )
}
