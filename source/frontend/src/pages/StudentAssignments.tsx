import { useEffect, useMemo, useState } from 'react'
import { CalendarClock, CheckCircle2, ClipboardList } from 'lucide-react'
import { Link } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge, Button, Card } from '@/components/ui'
import { assignmentApi, type Assignment } from '@/features/assignment/api'

type AssignmentStatus = 'pending' | 'overdue' | 'submitted' | 'late' | 'returned' | 'graded'
type Filter = 'all' | 'pending' | 'submitted' | 'returned'

const filters: Array<{ id: Filter; label: string }> = [
  { id: 'all', label: 'Semua' },
  { id: 'pending', label: 'Perlu dikerjakan' },
  { id: 'submitted', label: 'Terkirim' },
  { id: 'returned', label: 'Sudah dinilai' },
]

export default function StudentAssignments() {
  const [items, setItems] = useState<Assignment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState<Filter>('all')

  useEffect(() => {
    let active = true
    assignmentApi.student.list()
      .then(result => {
        if (active) setItems(result.data)
      })
      .catch(cause => {
        if (active) setError(cause instanceof Error ? cause.message : 'Gagal memuat tugas.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const visible = useMemo(() => items.filter(assignment => {
    const status = statusOf(assignment)
    if (filter === 'all') return true
    if (filter === 'pending') return status === 'pending' || status === 'overdue'
    if (filter === 'submitted') return status === 'submitted' || status === 'late'
    return status === 'returned' || status === 'graded'
  }), [items, filter])

  return (
    <AppShell title="Tugas & Deadline">
      <PageHeader
        eyebrow="Assignment Center"
        title="Tugas Saya"
        description="Prioritaskan deadline, kirim pekerjaan, dan pantau feedback guru."
      />

      {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

      <div className="mb-6 flex flex-wrap gap-2">
        {filters.map(option => (
          <button
            key={option.id}
            type="button"
            aria-pressed={filter === option.id}
            onClick={() => setFilter(option.id)}
            className={`rounded-xl border px-3 py-2 text-xs font-semibold ${filter === option.id ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-200 bg-white text-slate-600'}`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map(item => <Card key={item} className="h-56 animate-pulse bg-slate-100" />)}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {visible.map(assignment => {
            const submission = assignment.student_submission
            const status = statusOf(assignment)
            const needsWork = status === 'pending' || status === 'overdue'

            return (
              <Card key={assignment.id} className="p-5">
                <div className="flex items-start justify-between">
                  <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><ClipboardList size={18} /></div>
                  <Badge tone={statusTone(status)}>{statusLabel(status)}</Badge>
                </div>
                <h2 className="mt-5 text-base font-semibold">{assignment.title}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {assignment.classroom?.teaching_assignment?.subject?.name ?? assignment.classroom?.title ?? 'Kelas'}
                  {assignment.classroom?.teaching_assignment?.class_group?.name ? ` • ${assignment.classroom.teaching_assignment.class_group.name}` : ''}
                </p>
                <div className="mt-5 flex items-center gap-2 text-xs text-slate-500">
                  <CalendarClock size={14} />
                  {assignment.due_at ? formatDate(assignment.due_at) : 'Tanpa deadline'}
                </div>
                {submission?.score != null && (
                  <div className="mt-4 rounded-xl bg-emerald-50 p-3">
                    <p className="text-[10px] font-semibold uppercase text-emerald-600">Nilai</p>
                    <b className="mt-1 block text-xl text-emerald-800">{Number(submission.score)}/{Number(assignment.max_score)}</b>
                  </div>
                )}
                <Link to={`/assignments/${assignment.id}`}>
                  <Button variant={needsWork ? 'primary' : 'secondary'} className="mt-5 w-full">
                    {needsWork ? 'Kerjakan tugas' : 'Buka detail'}
                  </Button>
                </Link>
              </Card>
            )
          })}
        </div>
      )}

      {!loading && !error && visible.length === 0 && (
        <Card className="mt-5 border-dashed p-8 text-center shadow-none">
          <CheckCircle2 className="mx-auto text-emerald-500" />
          <p className="mt-3 text-sm font-semibold">Tidak ada tugas pada kategori ini.</p>
        </Card>
      )}
    </AppShell>
  )
}

function statusOf(assignment: Assignment): AssignmentStatus {
  const status = assignment.student_submission?.status
  if (status === 'returned' || status === 'graded' || status === 'submitted' || status === 'late') return status
  if (assignment.is_overdue) return 'overdue'
  return 'pending'
}

function statusLabel(status: AssignmentStatus) {
  if (status === 'returned' || status === 'graded') return 'Sudah dinilai'
  if (status === 'late') return 'Terlambat dikirim'
  if (status === 'submitted') return 'Terkirim'
  if (status === 'overdue') return 'Lewat deadline'
  return 'Belum dikerjakan'
}

function statusTone(status: AssignmentStatus): 'blue' | 'green' | 'amber' | 'red' {
  if (status === 'returned' || status === 'graded') return 'green'
  if (status === 'submitted') return 'blue'
  if (status === 'overdue') return 'red'
  return 'amber'
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}
