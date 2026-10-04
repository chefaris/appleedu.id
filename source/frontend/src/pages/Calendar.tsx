import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, ClipboardList, FileQuestion } from 'lucide-react'
import { Link } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge, Button, Card } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthContext'
import { assignmentApi, type Assignment } from '@/features/assignment/api'
import { quizApi, type Quiz } from '@/features/quiz/api'

type CalendarEvent = {
  id: number
  title: string
  subject: string
  date: string
  href: string
  kind: 'Tugas' | 'Kuis'
}

const weekdays = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

export default function Calendar() {
  const { user } = useAuth()
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    async function loadEvents() {
      setLoading(true)
      setError('')
      try {
        const [assignmentResult, quizResult] = user?.role === 'teacher'
          ? await Promise.all([assignmentApi.teacher.list(), quizApi.teacher.list()])
          : await Promise.all([assignmentApi.student.list(), quizApi.student.list()])

        if (!active) return
        setEvents([
          ...assignmentResult.data
            .filter((assignment: Assignment) => Boolean(assignment.due_at))
            .map((assignment: Assignment) => ({
              id: assignment.id,
              title: assignment.title,
              subject: assignment.classroom?.teaching_assignment?.subject?.name ?? assignment.classroom?.title ?? 'Kelas',
              date: assignment.due_at!,
              href: user?.role === 'teacher' ? `/teacher/assignments/${assignment.id}` : `/assignments/${assignment.id}`,
              kind: 'Tugas' as const,
            })),
          ...quizResult.data
            .filter((quiz: Quiz) => Boolean(quiz.closes_at))
            .map((quiz: Quiz) => ({
              id: quiz.id,
              title: quiz.title,
              subject: quiz.classroom?.teaching_assignment?.subject?.name ?? quiz.classroom?.title ?? 'Kelas',
              date: quiz.closes_at!,
              href: user?.role === 'teacher' ? `/teacher/quizzes/${quiz.id}` : `/quiz/${quiz.id}`,
              kind: 'Kuis' as const,
            })),
        ])
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Gagal memuat agenda.')
      } finally {
        if (active) setLoading(false)
      }
    }

    if (user?.role === 'student' || user?.role === 'teacher') void loadEvents()
    else {
      setEvents([])
      setLoading(false)
    }

    return () => {
      active = false
    }
  }, [user?.role])

  const cells = useMemo(() => monthCells(month), [month])
  const eventsByDay = useMemo(() => {
    const grouped = new Map<string, CalendarEvent[]>()
    for (const event of events) {
      const key = dateKey(new Date(event.date))
      grouped.set(key, [...(grouped.get(key) ?? []), event])
    }
    return grouped
  }, [events])
  const upcomingEvents = useMemo(() => events
    .filter(event => new Date(event.date).getTime() >= Date.now())
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .slice(0, 5), [events])

  function moveMonth(offset: number) {
    setMonth(current => new Date(current.getFullYear(), current.getMonth() + offset, 1))
  }

  return (
    <AppShell title="Kalender Belajar">
      <PageHeader
        eyebrow="Perencana akademik"
        title="Kalender Belajar"
        description="Lihat deadline tugas dan kuis yang tercatat untuk kelasmu."
      />

      {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
      {user?.role !== 'student' && user?.role !== 'teacher' && (
        <div className="mb-5 rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">
          Agenda kalender tersedia pada portal siswa dan guru.
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Agenda akademik</p>
              <h2 className="mt-1 text-base font-semibold capitalize">
                {new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(month)}
              </h2>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="icon" aria-label="Bulan sebelumnya" onClick={() => moveMonth(-1)}><ChevronLeft size={16} /></Button>
              <Button variant="secondary" size="sm" onClick={() => setMonth(startOfMonth(new Date()))}>Hari ini</Button>
              <Button variant="secondary" size="icon" aria-label="Bulan berikutnya" onClick={() => moveMonth(1)}><ChevronRight size={16} /></Button>
            </div>
          </div>
          <div className="scrollbar-thin overflow-x-auto">
            <div className="min-w-[700px]">
              <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50">
                {weekdays.map(day => <div key={day} className="border-r border-slate-100 px-3 py-3 text-center text-[9px] font-bold uppercase tracking-[.12em] text-slate-400 last:border-r-0">{day}</div>)}
              </div>
              <div className="grid grid-cols-7">
                {cells.map(day => {
                  const key = dateKey(day)
                  const dayEvents = eventsByDay.get(key) ?? []
                  const isCurrentMonth = day.getMonth() === month.getMonth()
                  const isToday = key === dateKey(new Date())
                  return (
                    <div key={key} className={`min-h-[112px] border-b border-r border-slate-100 p-2 last:border-r-0 ${isCurrentMonth ? '' : 'bg-slate-50/70'} ${isToday ? 'bg-blue-50/50' : ''}`}>
                      <span className={`grid h-7 w-7 place-items-center rounded-lg text-[10px] font-semibold ${isToday ? 'bg-blue-600 text-white' : isCurrentMonth ? 'text-slate-600' : 'text-slate-300'}`}>
                        {day.getDate()}
                      </span>
                      <div className="mt-1 space-y-1">
                        {dayEvents.slice(0, 2).map(event => (
                          <Link key={`${event.kind}-${event.id}`} to={event.href} title={`${event.kind}: ${event.title}`} className={`block truncate rounded-md border-l-2 px-2 py-1.5 text-[9px] font-semibold ${event.kind === 'Tugas' ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-violet-500 bg-violet-50 text-violet-800'}`}>
                            {event.title}
                          </Link>
                        ))}
                        {dayEvents.length > 2 && <span className="block px-2 text-[9px] text-slate-500">+{dayEvents.length - 2} agenda</span>}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
          {loading && <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">Memuat deadline...</p>}
        </Card>

        <aside>
          <Card className="p-5">
            <p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Agenda mendatang</p>
            <h2 className="mt-1 text-base font-semibold">Deadline terdekat</h2>
            <div className="mt-4 divide-y divide-slate-100">
              {loading ? (
                [1, 2, 3].map(item => <div key={item} className="h-16 animate-pulse border-b border-slate-100" />)
              ) : upcomingEvents.length ? (
                upcomingEvents.map(event => (
                  <Link key={`${event.kind}-${event.id}`} to={event.href} className="block py-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[10px] font-semibold text-blue-700">{formatDate(event.date)}</p>
                      <Badge tone={event.kind === 'Tugas' ? 'blue' : 'slate'}>{event.kind}</Badge>
                    </div>
                    <b className="mt-1 block text-sm text-slate-800">{event.title}</b>
                    <span className="mt-1 block text-xs text-slate-400">{event.subject}</span>
                  </Link>
                ))
              ) : (
                <p className="py-6 text-sm text-slate-500">Belum ada deadline mendatang.</p>
              )}
            </div>
          </Card>
        </aside>
      </div>
    </AppShell>
  )
}

function startOfMonth(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

function monthCells(month: Date) {
  const firstDay = startOfMonth(month)
  const offset = (firstDay.getDay() + 6) % 7
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  const cellCount = Math.ceil((offset + count) / 7) * 7
  return Array.from({ length: cellCount }, (_, index) => new Date(month.getFullYear(), month.getMonth(), index - offset + 1))
}

function dateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}
