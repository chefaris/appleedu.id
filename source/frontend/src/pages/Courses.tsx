import { useEffect, useMemo, useState } from 'react'
import { BookOpen, ChevronRight, Clock3, GraduationCap, Search } from 'lucide-react'
import { Link } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge, Card, Progress } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthContext'
import { classroomApi, type Classroom } from '@/features/classroom/api'
import AdminClassroomMonitoring from '@/pages/AdminClassroomMonitoring'

export default function Courses() {
  const { user } = useAuth()
  if (user?.role === 'admin') return <AdminClassroomMonitoring />

  const [items, setItems] = useState<Classroom[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    let active = true
    if (user?.role !== 'student') {
      setLoading(false)
      return () => {
        active = false
      }
    }

    classroomApi.student.list()
      .then(result => {
        if (active) setItems(result.data)
      })
      .catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'Gagal memuat kelas.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [user?.role])

  const visibleItems = useMemo(() => {
    const query = search.trim().toLocaleLowerCase('id')
    if (!query) return items
    return items.filter(classroom => [
      classroom.title,
      classroom.code,
      classroom.teaching_assignment?.subject?.name,
      classroom.teaching_assignment?.class_group?.name,
      classroom.teaching_assignment?.teacher?.name,
    ].some(value => value?.toLocaleLowerCase('id').includes(query)))
  }, [items, search])

  if (user?.role !== 'student') {
    return (
      <AppShell title="Kurikulum">
        <PageHeader eyebrow="Kelas Digital" title="Kelas pembelajaran" description="Daftar kelas siswa hanya tersedia pada portal siswa." />
        <Card className="p-6">
          <p className="text-sm text-slate-600">Masuk sebagai siswa untuk melihat ruang belajar yang diikuti.</p>
        </Card>
      </AppShell>
    )
  }

  return (
    <AppShell title="Kelas Saya">
      <PageHeader
        eyebrow="Ruang belajar"
        title="Kelas & Materi"
        description="Lihat kelas yang tersedia dan pantau progres materi belajarmu."
        action={
          <label className="flex h-10 w-full items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 sm:w-64">
            <Search size={16} className="shrink-0 text-slate-400" />
            <input
              aria-label="Cari kelas"
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder="Cari kelas atau mapel"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
          </label>
        }
      />

      {error && <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
        {loading
          ? [1, 2, 3].map(item => <Card key={item} className="h-64 animate-pulse bg-slate-100" />)
          : visibleItems.map(classroom => (
            <Link key={classroom.id} to={`/courses/${classroom.id}`} className="group">
              <Card className="h-full overflow-hidden p-0 transition group-hover:-translate-y-0.5 group-hover:shadow-lg">
                <div className="bg-[#0D1B36] p-5 text-white dashboard-grid">
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-[.15em] text-blue-300">
                        {classroom.code || classroom.teaching_assignment?.subject?.code}
                      </p>
                      <h2 className="mt-2 text-xl font-semibold">{classroom.title}</h2>
                    </div>
                    <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/10"><GraduationCap size={19} /></div>
                  </div>
                  <p className="mt-4 text-xs text-slate-300">
                    {classroom.teaching_assignment?.teacher?.name ?? 'Guru'}
                    {classroom.teaching_assignment?.class_group?.name ? ` • ${classroom.teaching_assignment.class_group.name}` : ''}
                  </p>
                </div>
                <div className="p-5">
                  <div className="flex items-end justify-between">
                    <div>
                      <p className="text-[10px] uppercase tracking-[.13em] text-slate-400">Progress</p>
                      <b className="mt-1 block text-2xl">{classroom.progress_percent ?? 0}%</b>
                    </div>
                    <Badge tone={(classroom.progress_percent ?? 0) >= 80 ? 'green' : 'blue'}>
                      {classroom.completed_materials_count ?? 0}/{classroom.materials_count ?? 0} materi
                    </Badge>
                  </div>
                  <Progress value={classroom.progress_percent ?? 0} className="mt-3 h-2" />
                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1.5"><BookOpen size={14} />{classroom.sections_count ?? 0} bab</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-blue-700">Buka kelas<ChevronRight size={14} /></span>
                  </div>
                </div>
              </Card>
            </Link>
          ))}
      </div>

      {!loading && !error && visibleItems.length === 0 && (
        <Card className="mt-5 border-dashed p-10 text-center shadow-none">
          <Clock3 className="mx-auto text-slate-300" />
          <p className="mt-3 text-sm font-semibold">{search ? 'Kelas tidak ditemukan' : 'Belum ada kelas yang dipublikasikan'}</p>
          <p className="mt-1 text-xs text-slate-500">
            {search ? 'Coba kata kunci lain.' : 'Kelas akan muncul setelah guru memublikasikannya.'}
          </p>
        </Card>
      )}
    </AppShell>
  )
}
