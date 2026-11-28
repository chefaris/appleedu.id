import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpenCheck,
  CheckCircle2,
  GraduationCap,
  LayoutGrid,
  List,
  Search,
  Users,
} from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import { Badge, Button, Card } from '@/components/ui'
import { gradeApi, type GradebookSummary } from '@/features/grades/api'

const fmt = (n: number | null | undefined) => (n == null ? '—' : n.toFixed(1))

export default function TeacherGradebooks() {
  const [items, setItems] = useState<GradebookSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all')
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid')
  const navigate = useNavigate()

  useEffect(() => {
    gradeApi.teacher
      .list()
      .then(r => setItems(r.data))
      .catch(e => setError(e instanceof Error ? e.message : 'Gagal memuat gradebook'))
      .finally(() => setLoading(false))
  }, [])

  // Statistical calculations for top 4 cards
  const stats = useMemo(() => {
    const total = items.length
    const published = items.filter(x => x.settings.status === 'published').length
    const drafts = total - published

    const withAvg = items.filter(x => x.summary.class_average != null)
    const avgScore = withAvg.length
      ? withAvg.reduce((sum, x) => sum + (x.summary.class_average ?? 0), 0) / withAvg.length
      : null

    const totalAtRisk = items.reduce((sum, x) => sum + (x.summary.at_risk ?? 0), 0)

    return { total, published, drafts, avgScore, totalAtRisk }
  }, [items])

  // Filtered list
  const filteredItems = useMemo(() => {
    return items.filter(item => {
      // Status filter
      if (statusFilter !== 'all' && item.settings.status !== statusFilter) return false

      // Search filter
      if (search.trim()) {
        const q = search.toLowerCase()
        const subject = item.subject?.name?.toLowerCase() ?? ''
        const title = item.title.toLowerCase()
        const classGroup = item.class_group?.name?.toLowerCase() ?? ''
        if (!subject.includes(q) && !title.includes(q) && !classGroup.includes(q)) return false
      }

      return true
    })
  }, [items, statusFilter, search])

  return (
    <AppShell title="Penilaian">
      {/* Header Halaman (Sesuai Standar Ramping) */}
      <div className="mb-4">
        <h2 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
          Penilaian & Buku Nilai
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Satukan nilai tugas dan kuis, atur bobot, pantau progres belajar, lalu publikasikan nilai akhir ke siswa.
        </p>
      </div>

      {error && (
        <Card className="mb-4 border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </Card>
      )}

      {/* 4 Kartu Statistik Ringkasan Atas */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatCard
          icon={<BarChart3 size={16} />}
          value={loading ? '…' : String(stats.total)}
          label="Total Buku Nilai"
          note="Semua kelas ajar"
        />
        <StatCard
          icon={<CheckCircle2 size={16} />}
          value={loading ? '…' : String(stats.published)}
          label="Terpublikasi"
          note={`${stats.drafts} masih draft`}
        />
        <StatCard
          icon={<GraduationCap size={16} />}
          value={loading ? '…' : fmt(stats.avgScore)}
          label="Rata-rata Nilai"
          note="Nilai gabungan kelas"
        />
        <StatCard
          icon={<AlertTriangle size={16} />}
          value={loading ? '…' : String(stats.totalAtRisk)}
          label="Perlu Perhatian"
          note="Siswa butuh bimbingan"
          alertTone={stats.totalAtRisk > 0}
        />
      </div>

      {/* Toolbar Kontrol: Filter Status, Search, dan Grid/List Toggle */}
      <div className="mt-5 mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/70 pb-3">
        {/* Left: Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              statusFilter === 'all'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Semua</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                statusFilter === 'all' ? 'bg-slate-800 text-slate-200' : 'bg-slate-200 text-slate-600'
              }`}
            >
              {items.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('published')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              statusFilter === 'published'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Dipublikasikan</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                statusFilter === 'published'
                  ? 'bg-slate-800 text-slate-200'
                  : 'bg-slate-200 text-slate-600'
              }`}
            >
              {stats.published}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setStatusFilter('draft')}
            className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              statusFilter === 'draft'
                ? 'bg-slate-900 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            <span>Draft</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[10px] ${
                statusFilter === 'draft' ? 'bg-slate-800 text-slate-200' : 'bg-slate-200 text-slate-600'
              }`}
            >
              {stats.drafts}
            </span>
          </button>
        </div>

        {/* Right: Search & View Toggle */}
        <div className="flex items-center gap-2.5 self-end sm:self-auto">
          {/* Search Box */}
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Cari kelas / mapel..."
              className="h-8.5 w-40 sm:w-56 rounded-xl border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-700 outline-hidden focus:border-blue-500 transition"
            />
          </div>

          {/* Toggle Grid / List */}
          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                viewMode === 'grid'
                  ? 'bg-slate-900 text-white shadow-2xs'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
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
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
              }`}
              title="Tampilan List"
            >
              <List size={13} />
              <span>List</span>
            </button>
          </div>
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map(i => (
            <Card key={i} className="h-52 animate-pulse bg-white shadow-2xs" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <Card className="p-8 text-center text-xs text-slate-500 shadow-2xs">
          {search || statusFilter !== 'all'
            ? 'Tidak ada buku nilai yang cocok dengan filter pencarian.'
            : 'Belum ada kelas digital untuk gradebook.'}
        </Card>
      ) : viewMode === 'grid' ? (
        /* TAMPILAN GRID KOMPAK */
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filteredItems.map(item => {
            const isPublished = item.settings.status === 'published'
            const atRiskCount = item.summary.at_risk ?? 0
            const displaySubject = item.subject?.name || item.title
            const displayClass = item.class_group?.name || ''

            return (
              <Card
                key={item.id}
                className="group flex flex-col justify-between overflow-hidden border border-slate-200/90 p-3.5 shadow-2xs transition hover:shadow-xs"
              >
                <div>
                  {/* Card Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <Badge
                          tone={isPublished ? 'green' : 'slate'}
                          className="px-1.5 py-0 text-[9px] font-semibold"
                        >
                          {isPublished ? 'Dipublikasikan' : 'Draft'}
                        </Badge>
                        {displayClass && (
                          <span className="truncate text-[11px] font-medium text-slate-400">
                            {displayClass}
                          </span>
                        )}
                      </div>
                      <h3 className="mt-1.5 truncate text-xs font-bold text-slate-900">
                        {displaySubject}
                      </h3>
                      <p className="truncate text-[10px] text-slate-400">
                        {displayClass ? `Rombel: ${displayClass}` : item.title}
                      </p>
                    </div>

                    <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-700 shadow-2xs">
                      <BarChart3 size={15} />
                    </div>
                  </div>

                  {/* 3 Mini Stats */}
                  <div className="mt-3 grid grid-cols-3 gap-1.5">
                    <MiniIndicator
                      icon={<Users size={12} />}
                      label="Siswa"
                      value={String(item.summary.students)}
                    />
                    <MiniIndicator
                      icon={<BookOpenCheck size={12} />}
                      label="Rata-rata"
                      value={fmt(item.summary.class_average)}
                    />
                    <MiniIndicator
                      icon={<CheckCircle2 size={12} />}
                      label="Lulus"
                      value={
                        item.summary.pass_rate == null ? '—' : `${fmt(item.summary.pass_rate)}%`
                      }
                    />
                  </div>

                  {/* Strip Info Perhatian & Bobot */}
                  <div className="mt-2.5 flex items-center justify-between rounded-lg bg-slate-50 px-2.5 py-1.5 text-[10px]">
                    <span
                      className={`flex items-center gap-1 font-medium ${
                        atRiskCount > 0 ? 'text-amber-700' : 'text-slate-500'
                      }`}
                    >
                      <AlertTriangle
                        size={11}
                        className={atRiskCount > 0 ? 'text-amber-500 shrink-0' : 'text-slate-400 shrink-0'}
                      />
                      <span>{atRiskCount} perlu perhatian</span>
                    </span>
                    <span className="font-semibold text-slate-500">
                      Tugas {item.settings.assignment_weight}% • Kuis {item.settings.quiz_weight}%
                    </span>
                  </div>
                </div>

                {/* Tombol Aksi */}
                <Button
                  onClick={() => navigate(`/teacher/gradebook/${item.id}`)}
                  className="mt-3 flex h-8 w-full items-center justify-between px-3 text-xs font-semibold shadow-2xs"
                >
                  <span>Buka Gradebook</span>
                  <ArrowRight size={13} />
                </Button>
              </Card>
            )
          })}
        </div>
      ) : (
        /* TAMPILAN LIST (TABEL BERSIH) */
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-2xs">
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                <tr className="whitespace-nowrap">
                  <th className="py-3 pl-4 pr-3">Kelas & Mapel</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-center">Siswa</th>
                  <th className="px-3 py-3 text-center">Rata-rata</th>
                  <th className="px-3 py-3 text-center">Kelulusan</th>
                  <th className="px-3 py-3">Perhatian</th>
                  <th className="px-3 py-3">Bobot</th>
                  <th className="py-3 pl-3 pr-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map(item => {
                  const isPublished = item.settings.status === 'published'
                  const atRiskCount = item.summary.at_risk ?? 0
                  const displaySubject = item.subject?.name || item.title
                  const displayClass = item.class_group?.name || ''

                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-slate-50/60"
                    >
                      <td className="py-2.5 pl-4 pr-3">
                        <div className="font-bold text-slate-900">
                          {displaySubject}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {displayClass ? `Kelas ${displayClass}` : item.title}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <Badge
                          tone={isPublished ? 'green' : 'slate'}
                          className="px-1.5 py-0 text-[9px] font-semibold"
                        >
                          {isPublished ? 'Dipublikasikan' : 'Draft'}
                        </Badge>
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono font-medium text-slate-700 whitespace-nowrap">
                        {item.summary.students}
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono font-semibold text-slate-800 whitespace-nowrap">
                        {fmt(item.summary.class_average)}
                      </td>
                      <td className="px-3 py-2.5 text-center font-mono font-medium text-slate-700 whitespace-nowrap">
                        {item.summary.pass_rate == null
                          ? '—'
                          : `${fmt(item.summary.pass_rate)}%`}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {atRiskCount > 0 ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                            <AlertTriangle size={11} className="text-amber-500" />
                            {atRiskCount} remedial
                          </span>
                        ) : (
                          <span className="text-[10px] font-medium text-emerald-600">
                            Aman (0)
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-[10px] text-slate-500 font-medium">
                        T {item.settings.assignment_weight}% • Q {item.settings.quiz_weight}%
                      </td>
                      <td className="py-2.5 pl-3 pr-4 text-right">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => navigate(`/teacher/gradebook/${item.id}`)}
                          className="h-7 gap-1 px-2.5 text-[11px] font-semibold"
                        >
                          <span>Buka</span>
                          <ArrowRight size={12} />
                        </Button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </AppShell>
  )
}

function StatCard({
  icon,
  value,
  label,
  note,
  alertTone,
}: {
  icon: React.ReactNode
  value: string
  label: string
  note: string
  alertTone?: boolean
}) {
  return (
    <Card className="flex items-center gap-2.5 p-3 shadow-2xs">
      <div
        className={`grid h-8.5 w-8.5 shrink-0 place-items-center rounded-xl shadow-2xs ${
          alertTone
            ? 'bg-amber-50 text-amber-600'
            : 'bg-blue-50 text-blue-600'
        }`}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-mono text-lg font-bold leading-none tracking-tight text-slate-900">
          {value}
        </p>
        <p className="mt-0.5 truncate text-xs font-semibold text-slate-700">{label}</p>
        <p className="mt-0.5 truncate text-[10px] text-slate-400">{note}</p>
      </div>
    </Card>
  )
}

function MiniIndicator({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode
  label: string
  value: string
}) {
  return (
    <div className="rounded-lg border border-slate-100 bg-white p-2">
      <div className="flex items-center gap-1 text-slate-400">
        {icon}
        <span className="text-[9px] font-medium">{label}</span>
      </div>
      <p className="mt-1 font-mono text-xs font-bold text-slate-900">{value}</p>
    </div>
  )
}
