import { useEffect, useMemo, useState } from 'react'
import {
  Bell,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  FileQuestion,
  Filter,
  Megaphone,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react'
import { Link } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { Badge, Button, Card } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthContext'
import { assignmentApi, type Assignment } from '@/features/assignment/api'
import { quizApi, type Quiz } from '@/features/quiz/api'
import { reminderApi, type PersonalReminder, type ReminderColor } from '@/features/calendar/api'
import { classroomApi, type Classroom } from '@/features/classroom/api'

type CalendarEvent = {
  id: number | string
  title: string
  subject: string
  date: string // "YYYY-MM-DD" or ISO string
  time?: string | null
  href?: string
  kind: 'Tugas' | 'Kuis' | 'Pengingat' | 'Pengumuman'
  color?: ReminderColor
  isCompleted?: boolean
  description?: string | null
  isGlobal?: boolean
  audience?: 'all' | 'teacher' | 'student'
  creatorRole?: string | null
  creatorName?: string | null
}

const weekdays = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

const colorStyles: Record<ReminderColor, { dot: string; bg: string; text: string; border: string; ring: string }> = {
  indigo: { dot: 'bg-indigo-600', bg: 'bg-indigo-50', text: 'text-indigo-800', border: 'border-indigo-200', ring: 'ring-indigo-400' },
  blue: { dot: 'bg-blue-500', bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200', ring: 'ring-blue-400' },
  emerald: { dot: 'bg-emerald-500', bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200', ring: 'ring-emerald-400' },
  amber: { dot: 'bg-amber-500', bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200', ring: 'ring-amber-400' },
  purple: { dot: 'bg-purple-500', bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200', ring: 'ring-purple-400' },
  rose: { dot: 'bg-rose-500', bg: 'bg-rose-50', text: 'text-rose-700', border: 'border-rose-200', ring: 'ring-rose-400' },
}

export default function Calendar() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const isTeacher = user?.role === 'teacher'

  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [selectedDate, setSelectedDate] = useState(() => dateKey(new Date()))

  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [classrooms, setClassrooms] = useState<Classroom[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Filter state
  const [selectedClass, setSelectedClass] = useState<string>('all')
  const [selectedKind, setSelectedKind] = useState<'all' | 'Pengumuman' | 'Tugas' | 'Kuis' | 'Pengingat'>('all')

  // Modal tambah agenda / pengingat state
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [formTitle, setFormTitle] = useState('')
  const [formDate, setFormDate] = useState(selectedDate)
  const [formTime, setFormTime] = useState('')
  const [formColor, setFormColor] = useState<ReminderColor>(isAdmin ? 'indigo' : 'blue')
  const [formDesc, setFormDesc] = useState('')
  const [formIsGlobal, setFormIsGlobal] = useState(isAdmin)
  const [formAudience, setFormAudience] = useState<'all' | 'teacher' | 'student'>('all')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [modalError, setModalError] = useState('')

  // Load all events (assignments, quizzes, personal reminders, announcements)
  async function loadData() {
    setLoading(true)
    setError('')
    try {
      const [assignmentResult, quizResult, reminderResult, classroomResult] = await Promise.all([
        isAdmin
          ? Promise.resolve({ data: [] as Assignment[] })
          : isTeacher
          ? assignmentApi.teacher.list()
          : assignmentApi.student.list(),
        isAdmin
          ? Promise.resolve({ data: [] as Quiz[] })
          : isTeacher
          ? quizApi.teacher.list()
          : quizApi.student.list(),
        reminderApi.list().catch(() => ({ data: [] as PersonalReminder[] })),
        isAdmin
          ? Promise.resolve({ data: [] as Classroom[] })
          : isTeacher
          ? classroomApi.teacher.list().catch(() => ({ data: [] }))
          : classroomApi.student.list().catch(() => ({ data: [] })),
      ])

      setClassrooms(classroomResult.data ?? [])

      const assignmentEvents: CalendarEvent[] = (assignmentResult.data ?? [])
        .filter((assignment: Assignment) => Boolean(assignment.due_at))
        .map((assignment: Assignment) => {
          const rawSubject = assignment.classroom?.teaching_assignment?.subject?.name ?? assignment.classroom?.title ?? 'Kelas'
          return {
            id: `assignment-${assignment.id}`,
            title: assignment.title,
            subject: rawSubject,
            date: assignment.due_at!.substring(0, 10),
            time: formatTimeOnly(assignment.due_at!),
            href: isTeacher ? `/teacher/assignments/${assignment.id}` : `/assignments/${assignment.id}`,
            kind: 'Tugas' as const,
          }
        })

      const quizEvents: CalendarEvent[] = (quizResult.data ?? [])
        .filter((quiz: Quiz) => Boolean(quiz.closes_at))
        .map((quiz: Quiz) => {
          const rawSubject = quiz.classroom?.teaching_assignment?.subject?.name ?? quiz.classroom?.title ?? 'Kelas'
          return {
            id: `quiz-${quiz.id}`,
            title: quiz.title,
            subject: rawSubject,
            date: quiz.closes_at!.substring(0, 10),
            time: formatTimeOnly(quiz.closes_at!),
            href: isTeacher ? `/teacher/quizzes/${quiz.id}` : `/quiz/${quiz.id}`,
            kind: 'Kuis' as const,
          }
        })

      const reminderEvents: CalendarEvent[] = (reminderResult.data ?? []).map((rem: PersonalReminder) => {
        const isGlobal = Boolean(rem.is_global)
        const audienceLabel =
          rem.audience === 'teacher'
            ? 'Khusus Dewan Guru'
            : rem.audience === 'student'
            ? 'Khusus Seluruh Siswa'
            : 'Pengumuman Resmi Sekolah'

        return {
          id: `reminder-${rem.id}`,
          title: rem.title,
          subject: isGlobal ? audienceLabel : rem.description || 'Pengingat Pribadi',
          date: rem.reminder_date,
          time: rem.reminder_time,
          kind: isGlobal ? ('Pengumuman' as const) : ('Pengingat' as const),
          color: rem.color || (isGlobal ? 'indigo' : 'blue'),
          isCompleted: rem.is_completed,
          description: rem.description,
          isGlobal,
          audience: rem.audience,
          creatorRole: rem.creator_role,
          creatorName: rem.user?.name,
        }
      })

      setEvents([...assignmentEvents, ...quizEvents, ...reminderEvents])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal memuat agenda.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (user?.role) {
      void loadData()
    } else {
      setEvents([])
      setLoading(false)
    }
  }, [user?.role])

  // Extract unique classroom names for filtering
  const availableClasses = useMemo(() => {
    const names = new Set<string>()
    classrooms.forEach(c => {
      const name = c.teaching_assignment?.subject?.name ?? c.title
      if (name) names.add(name)
    })
    events.forEach(e => {
      if (e.kind !== 'Pengingat' && e.kind !== 'Pengumuman' && e.subject) names.add(e.subject)
    })
    return Array.from(names).sort()
  }, [classrooms, events])

  // Filtered events
  const filteredEvents = useMemo(() => {
    return events.filter(e => {
      if (selectedKind !== 'all' && e.kind !== selectedKind) return false
      if (selectedClass !== 'all' && e.kind !== 'Pengingat' && e.kind !== 'Pengumuman' && e.subject !== selectedClass) return false
      return true
    })
  }, [events, selectedKind, selectedClass])

  // Calendar cells
  const cells = useMemo(() => monthCells(month), [month])

  // Group events by day key
  const eventsByDay = useMemo(() => {
    const grouped = new Map<string, CalendarEvent[]>()
    for (const event of filteredEvents) {
      const key = event.date.substring(0, 10)
      grouped.set(key, [...(grouped.get(key) ?? []), event])
    }
    return grouped
  }, [filteredEvents])

  // Selected date events
  const selectedDateEvents = useMemo(() => {
    return filteredEvents.filter(event => event.date.substring(0, 10) === selectedDate)
  }, [filteredEvents, selectedDate])

  // Upcoming events (5 nearest future items)
  const upcomingEvents = useMemo(() => {
    const todayStr = dateKey(new Date())
    return filteredEvents
      .filter(event => event.date.substring(0, 10) >= todayStr && !event.isCompleted)
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 5)
  }, [filteredEvents])

  function moveMonth(offset: number) {
    setMonth(current => new Date(current.getFullYear(), current.getMonth() + offset, 1))
  }

  function handleOpenCreateModal(presetDate?: string) {
    setFormTitle('')
    setFormDate(presetDate || selectedDate)
    setFormTime('')
    setFormColor(isAdmin ? 'indigo' : 'blue')
    setFormDesc('')
    setFormIsGlobal(isAdmin)
    setFormAudience('all')
    setModalError('')
    setIsModalOpen(true)
  }

  async function handleSaveReminder(e: React.FormEvent) {
    e.preventDefault()
    if (!formTitle.trim()) {
      setModalError('Judul agenda wajib diisi.')
      return
    }
    if (!formDate) {
      setModalError('Tanggal agenda wajib dipilih.')
      return
    }

    setIsSubmitting(true)
    setModalError('')
    try {
      const res = await reminderApi.create({
        title: formTitle.trim(),
        description: formDesc.trim() || null,
        reminder_date: formDate,
        reminder_time: formTime || null,
        color: formColor,
        is_global: isAdmin ? formIsGlobal : false,
        audience: isAdmin && formIsGlobal ? formAudience : 'all',
      })

      const newRem = res.data
      const isGlobal = Boolean(newRem.is_global)
      const audienceLabel =
        newRem.audience === 'teacher'
          ? 'Khusus Dewan Guru'
          : newRem.audience === 'student'
          ? 'Khusus Seluruh Siswa'
          : 'Pengumuman Resmi Sekolah'

      const newEvent: CalendarEvent = {
        id: `reminder-${newRem.id}`,
        title: newRem.title,
        subject: isGlobal ? audienceLabel : newRem.description || 'Pengingat Pribadi',
        date: newRem.reminder_date,
        time: newRem.reminder_time,
        kind: isGlobal ? 'Pengumuman' : 'Pengingat',
        color: newRem.color,
        isCompleted: newRem.is_completed,
        description: newRem.description,
        isGlobal,
        audience: newRem.audience,
        creatorRole: newRem.creator_role,
        creatorName: newRem.user?.name,
      }

      setEvents(prev => [...prev, newEvent])
      setIsModalOpen(false)
      setSelectedDate(newRem.reminder_date)
    } catch (cause) {
      setModalError(cause instanceof Error ? cause.message : 'Gagal menyimpan agenda.')
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleToggleComplete(event: CalendarEvent) {
    if (event.kind !== 'Pengingat' && event.kind !== 'Pengumuman') return
    // Non-admin cannot complete/alter global announcements
    if (event.isGlobal && !isAdmin) return

    const rawId = Number(String(event.id).replace('reminder-', ''))
    if (!rawId) return

    const nextState = !event.isCompleted
    setEvents(prev =>
      prev.map(e => (e.id === event.id ? { ...e, isCompleted: nextState } : e))
    )

    try {
      await reminderApi.update(rawId, { is_completed: nextState })
    } catch {
      // Revert on error
      setEvents(prev =>
        prev.map(e => (e.id === event.id ? { ...e, isCompleted: !nextState } : e))
      )
    }
  }

  async function handleDeleteReminder(event: CalendarEvent) {
    if (event.kind !== 'Pengingat' && event.kind !== 'Pengumuman') return
    // Non-admin cannot delete global announcements
    if (event.isGlobal && !isAdmin) return

    const rawId = Number(String(event.id).replace('reminder-', ''))
    if (!rawId) return

    const confirmMsg = event.isGlobal
      ? `Hapus Pengumuman Sekolah "${event.title}"?\nPengumuman ini akan ditarik dari kalender seluruh guru dan siswa.`
      : `Hapus pengingat "${event.title}"?`

    if (!window.confirm(confirmMsg)) return

    setEvents(prev => prev.filter(e => e.id !== event.id))
    try {
      await reminderApi.remove(rawId)
    } catch (cause) {
      alert('Gagal menghapus: ' + (cause instanceof Error ? cause.message : 'Error'))
      void loadData()
    }
  }

  const kindOptions = useMemo(() => {
    if (isAdmin) {
      return ['all', 'Pengumuman', 'Pengingat'] as const
    }
    return ['all', 'Pengumuman', 'Tugas', 'Kuis', 'Pengingat'] as const
  }, [isAdmin])

  return (
    <AppShell title={isAdmin ? 'Agenda Sekolah' : 'Kalender Belajar'}>
      {/* Page Header */}
      <div className="mb-4 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
            {isAdmin ? 'Agenda & Kalender Sekolah' : 'Kalender & Agenda Belajar'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {isAdmin
              ? 'Kelola pengumuman agenda resmi sekolah yang disiarkan ke kalender seluruh dewan guru & siswa.'
              : 'Pantau pengumuman resmi sekolah, deadline tugas, kuis, serta pengingat agenda Anda.'}
          </p>
        </div>
        <Button
          onClick={() => handleOpenCreateModal(selectedDate)}
          className="flex h-8 shrink-0 items-center gap-1.5 px-3 text-xs font-semibold shadow-xs bg-indigo-600 hover:bg-indigo-700 text-white"
        >
          <Plus size={14} />
          <span>{isAdmin ? 'Tambah Agenda / Pengumuman' : 'Tambah Pengingat'}</span>
        </Button>
      </div>

      {error && (
        <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-500">
            <Filter size={14} className="text-slate-400" />
            Filter:
          </span>

          {/* Filter Pills */}
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-0.5 text-xs">
            {kindOptions.map(kind => {
              const active = selectedKind === kind
              const count =
                kind === 'all'
                  ? events.length
                  : events.filter(e => e.kind === kind).length

              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setSelectedKind(kind)}
                  className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
                    active
                      ? 'bg-white font-semibold text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <span>{kind === 'all' ? 'Semua' : kind}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                      active ? 'bg-slate-100 text-slate-700' : 'bg-slate-200/60 text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              )
            })}
          </div>

          {/* Classroom Selector */}
          {availableClasses.length > 0 && (
            <select
              value={selectedClass}
              onChange={e => setSelectedClass(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs font-medium text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-hidden"
              aria-label="Pilih kelas"
            >
              <option value="all">Semua Kelas & Mapel</option>
              {availableClasses.map(cls => (
                <option key={cls} value={cls}>
                  {cls}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <span className="h-2 w-2 rounded-full bg-indigo-600" /> Pengumuman Resmi
          </span>
          {!isAdmin && (
            <>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-blue-500" /> Tugas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-purple-500" /> Kuis
              </span>
            </>
          )}
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-amber-500" /> Pengingat Pribadi
          </span>
        </div>
      </div>

      {/* Main 2-Column Responsive Workspace */}
      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(330px,1fr)] xl:grid-cols-[minmax(0,1.4fr)_380px]">
        {/* Left Column: Compact Monthly Calendar Grid */}
        <Card className="overflow-hidden p-0 shadow-sm">
          {/* Calendar Month Header */}
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/50 px-4 py-3 sm:px-5">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Kalender Bulanan</p>
              <h2 className="text-base font-bold capitalize text-slate-800">
                {new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(month)}
              </h2>
            </div>
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="icon"
                aria-label="Bulan sebelumnya"
                onClick={() => moveMonth(-1)}
                className="h-8 w-8"
              >
                <ChevronLeft size={15} />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const now = new Date()
                  setMonth(startOfMonth(now))
                  setSelectedDate(dateKey(now))
                }}
                className="h-8 px-2.5 text-xs font-semibold"
              >
                Hari Ini
              </Button>
              <Button
                variant="secondary"
                size="icon"
                aria-label="Bulan berikutnya"
                onClick={() => moveMonth(1)}
                className="h-8 w-8"
              >
                <ChevronRight size={15} />
              </Button>
            </div>
          </div>

          {/* Calendar Grid Container */}
          <div className="w-full overflow-hidden">
            <div className="w-full">
              {/* Day Name Headers */}
              <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50 text-center">
                {weekdays.map(day => (
                  <div
                    key={day}
                    className="border-r border-slate-100 py-2 text-[10px] font-bold uppercase tracking-[.1em] text-slate-400 last:border-r-0"
                  >
                    {day}
                  </div>
                ))}
              </div>

              {/* Day Cells Grid */}
              <div className="grid grid-cols-7">
                {cells.map(day => {
                  const key = dateKey(day)
                  const dayEvents = eventsByDay.get(key) ?? []
                  const isCurrentMonth = day.getMonth() === month.getMonth()
                  const isToday = key === dateKey(new Date())
                  const isSelected = key === selectedDate

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedDate(key)}
                      className={`group relative flex min-h-[58px] flex-col border-b border-r border-slate-100 p-1.5 text-left transition-colors last:border-r-0 sm:min-h-[64px] ${
                        !isCurrentMonth ? 'bg-slate-50/40 text-slate-300' : 'bg-white hover:bg-slate-50/80'
                      } ${isSelected ? 'bg-blue-50/70 ring-2 ring-blue-500 ring-inset' : ''}`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`grid h-6 w-6 place-items-center rounded-lg text-xs font-semibold transition-all ${
                            isToday
                              ? 'bg-blue-600 text-white shadow-xs'
                              : isSelected
                              ? 'bg-blue-200 text-blue-900 font-bold'
                              : isCurrentMonth
                              ? 'text-slate-700'
                              : 'text-slate-300'
                          }`}
                        >
                          {day.getDate()}
                        </span>

                        {dayEvents.length > 0 && (
                          <span className="text-[10px] font-bold text-slate-400">
                            {dayEvents.length}
                          </span>
                        )}
                      </div>

                      {/* Event Dots / Compact Mini Bar */}
                      <div className="mt-1 flex flex-1 flex-col justify-end gap-0.5 overflow-hidden">
                        {dayEvents.slice(0, 1).map(ev => {
                          const isDone = ev.isCompleted
                          const remStyle = colorStyles[ev.color ?? 'amber'] || colorStyles.amber
                          const colorClass =
                            ev.kind === 'Pengumuman' || ev.isGlobal
                              ? 'bg-indigo-100 text-indigo-900 border-l-2 border-indigo-600 font-semibold'
                              : ev.kind === 'Tugas'
                              ? 'bg-blue-100 text-blue-800 border-l-2 border-blue-600'
                              : ev.kind === 'Kuis'
                              ? 'bg-purple-100 text-purple-800 border-l-2 border-purple-600'
                              : `${remStyle.bg} ${remStyle.text} border-l-2 ${remStyle.dot.replace('bg-', 'border-')}`

                          return (
                            <div
                              key={ev.id}
                              className={`truncate rounded-sm px-1 py-0.5 text-[9px] font-medium leading-tight ${colorClass} ${
                                isDone ? 'line-through opacity-60' : ''
                              }`}
                            >
                              {ev.title}
                            </div>
                          )
                        })}

                        {dayEvents.length > 1 && (
                          <div className="flex items-center gap-1 px-0.5">
                            <span className="text-[9px] font-semibold text-slate-400">
                              +{dayEvents.length - 1} lagi
                            </span>
                            <div className="flex gap-0.5">
                              {dayEvents.slice(1, 4).map(ev => {
                                const dotColor =
                                  ev.kind === 'Pengumuman' || ev.isGlobal
                                    ? 'bg-indigo-600'
                                    : ev.kind === 'Tugas'
                                    ? 'bg-blue-500'
                                    : ev.kind === 'Kuis'
                                    ? 'bg-purple-500'
                                    : colorStyles[ev.color ?? 'amber']?.dot || 'bg-amber-500'
                                return <span key={ev.id} className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          {loading && (
            <div className="border-t border-slate-100 px-4 py-2.5 text-center text-xs text-slate-500">
              Memuat data agenda & kegiatan...
            </div>
          )}
        </Card>

        {/* Right Column: Selected Day Details + Upcoming Deadlines */}
        <div className="flex flex-col gap-4">
          {/* Card 1: Agenda Tanggal Terpilih */}
          <Card className="flex flex-col p-4 shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">
                  Agenda Tanggal Terpilih
                </p>
                <h3 className="text-sm font-bold text-slate-800">
                  {formatFullDate(selectedDate)}
                </h3>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleOpenCreateModal(selectedDate)}
                className="h-7 gap-1 px-2 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50"
              >
                <Plus size={13} />
                <span>{isAdmin ? 'Tambah Agenda' : 'Pengingat'}</span>
              </Button>
            </div>

            {/* List Events on Selected Date */}
            <div className="mt-3 max-h-[290px] space-y-2 overflow-y-auto pr-1 scrollbar-thin">
              {selectedDateEvents.length > 0 ? (
                selectedDateEvents.map(event => {
                  const isAnnouncement = event.kind === 'Pengumuman' || event.isGlobal
                  const isReminder = event.kind === 'Pengingat'
                  const isDone = Boolean(event.isCompleted)
                  const remStyle = colorStyles[event.color ?? 'amber'] || colorStyles.amber

                  return (
                    <div
                      key={event.id}
                      className={`group relative flex items-start gap-2.5 rounded-xl border p-2.5 transition-all ${
                        isDone
                          ? 'border-slate-200 bg-slate-50/70 opacity-60'
                          : isAnnouncement
                          ? 'border-indigo-200 bg-indigo-50/50 shadow-xs'
                          : isReminder
                          ? `${remStyle.border} ${remStyle.bg}`
                          : event.kind === 'Tugas'
                          ? 'border-blue-200/80 bg-blue-50/30'
                          : 'border-purple-200/80 bg-purple-50/30'
                      }`}
                    >
                      {/* Checkbox for Reminders or Announcement / Icon for Academic */}
                      {isAnnouncement ? (
                        isAdmin ? (
                          <button
                            type="button"
                            onClick={() => handleToggleComplete(event)}
                            className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                              isDone
                                ? 'border-indigo-600 bg-indigo-600 text-white'
                                : 'border-indigo-300 bg-white hover:border-indigo-500'
                            }`}
                            title={isDone ? 'Tandai belum terlaksana' : 'Tandai terlaksana'}
                          >
                            {isDone && <Check size={11} strokeWidth={3} />}
                          </button>
                        ) : (
                          <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-indigo-100 text-indigo-700">
                            <Megaphone size={12} />
                          </div>
                        )
                      ) : isReminder ? (
                        <button
                          type="button"
                          onClick={() => handleToggleComplete(event)}
                          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                            isDone
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-slate-300 bg-white hover:border-slate-400'
                          }`}
                          title={isDone ? 'Tandai belum selesai' : 'Tandai selesai'}
                        >
                          {isDone && <Check size={11} strokeWidth={3} />}
                        </button>
                      ) : event.kind === 'Tugas' ? (
                        <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-blue-100 text-blue-700">
                          <ClipboardList size={12} />
                        </div>
                      ) : (
                        <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-purple-100 text-purple-700">
                          <FileQuestion size={12} />
                        </div>
                      )}

                      {/* Event Info */}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isAnnouncement ? (
                            <span className="inline-flex items-center gap-1 rounded-md bg-indigo-600 px-1.5 py-0.5 text-[9px] font-bold text-white shadow-2xs">
                              <Megaphone size={9} />
                              {event.audience === 'teacher'
                                ? 'AGENDA KHUSUS GURU'
                                : event.audience === 'student'
                                ? 'AGENDA SISWA'
                                : 'PENGUMUMAN SEKOLAH'}
                            </span>
                          ) : (
                            <Badge
                              tone={
                                event.kind === 'Tugas'
                                  ? 'blue'
                                  : event.kind === 'Kuis'
                                  ? 'slate'
                                  : event.color === 'emerald'
                                  ? 'green'
                                  : event.color === 'rose'
                                  ? 'red'
                                  : 'amber'
                              }
                              className="px-1.5 py-0 text-[9px] font-semibold"
                            >
                              {event.kind}
                            </Badge>
                          )}

                          {event.time && (
                            <span className="flex items-center gap-0.5 text-[10px] font-medium text-slate-500">
                              <Clock size={10} />
                              {event.time}
                            </span>
                          )}
                        </div>

                        {event.href ? (
                          <Link
                            to={event.href}
                            className={`mt-1 block truncate text-xs font-bold text-slate-800 hover:text-blue-600 hover:underline ${
                              isDone ? 'line-through text-slate-400' : ''
                            }`}
                          >
                            {event.title}
                          </Link>
                        ) : (
                          <p
                            className={`mt-1 text-xs font-bold ${
                              isAnnouncement ? 'text-indigo-950 font-extrabold' : 'text-slate-800'
                            } ${isDone ? 'line-through text-slate-400' : ''}`}
                          >
                            {event.title}
                          </p>
                        )}

                        <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                          {event.description || event.subject}
                        </p>

                        {isAnnouncement && event.creatorRole && (
                          <p className="mt-1 flex items-center gap-1 text-[10px] font-semibold text-indigo-600">
                            <span className="h-1 w-1 rounded-full bg-indigo-500" />
                            Disiarkan Resmi oleh Administrator Sekolah
                          </p>
                        )}
                      </div>

                      {/* Action buttons (Delete for admin or personal reminder creator) */}
                      {(isReminder || (isAnnouncement && isAdmin)) && (
                        <button
                          type="button"
                          onClick={() => handleDeleteReminder(event)}
                          className="opacity-0 transition-opacity hover:text-red-600 group-hover:opacity-100 text-slate-400"
                          title={isAnnouncement ? 'Hapus Pengumuman Sekolah' : 'Hapus pengingat'}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  )
                })
              ) : (
                <div className="py-6 text-center">
                  <div className="mx-auto grid h-9 w-9 place-items-center rounded-full bg-slate-100 text-slate-400">
                    <CalendarIcon size={18} />
                  </div>
                  <p className="mt-2 text-xs font-medium text-slate-600">
                    Tidak ada agenda pada tanggal ini.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleOpenCreateModal(selectedDate)}
                    className="mt-1 text-[11px] font-semibold text-indigo-600 hover:underline"
                  >
                    + {isAdmin ? 'Buat Agenda Sekolah' : 'Buat Pengingat Baru'}
                  </button>
                </div>
              )}
            </div>
          </Card>

          {/* Card 2: Deadline & Pengingat Mendatang */}
          <Card className="flex flex-col p-4 shadow-sm">
            <div className="border-b border-slate-100 pb-2.5">
              <p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">
                Agenda Mendatang
              </p>
              <h3 className="text-sm font-bold text-slate-800">
                {isAdmin ? '5 Agenda & Kegiatan Terdekat' : '5 Deadline & Jadwal Terdekat'}
              </h3>
            </div>

            <div className="mt-2 divide-y divide-slate-100">
              {loading ? (
                [1, 2, 3].map(item => (
                  <div key={item} className="h-12 animate-pulse py-2" />
                ))
              ) : upcomingEvents.length ? (
                upcomingEvents.map(event => {
                  const isAnnouncement = event.kind === 'Pengumuman' || event.isGlobal
                  return (
                    <div key={event.id} className="group flex items-center justify-between gap-2 py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`text-[10px] font-bold ${
                              isAnnouncement ? 'text-indigo-700' : 'text-blue-700'
                            }`}
                          >
                            {formatShortDate(event.date)}
                          </span>
                          {event.time && (
                            <span className="text-[10px] text-slate-400">• {event.time}</span>
                          )}
                          {isAnnouncement ? (
                            <span className="inline-flex items-center gap-0.5 rounded-sm bg-indigo-50 px-1 py-0.2 text-[8px] font-bold text-indigo-700 border border-indigo-200">
                              <Megaphone size={8} /> Agenda Resmi
                            </span>
                          ) : (
                            <Badge
                              tone={
                                event.kind === 'Tugas'
                                  ? 'blue'
                                  : event.kind === 'Kuis'
                                  ? 'slate'
                                  : event.color === 'emerald'
                                  ? 'green'
                                  : event.color === 'rose'
                                  ? 'red'
                                  : 'amber'
                              }
                              className="px-1 py-0 text-[8px]"
                            >
                              {event.kind}
                            </Badge>
                          )}
                        </div>
                        {event.href ? (
                          <Link
                            to={event.href}
                            className="mt-0.5 block truncate text-xs font-semibold text-slate-800 hover:text-blue-600"
                          >
                            {event.title}
                          </Link>
                        ) : (
                          <p
                            className={`mt-0.5 truncate text-xs font-semibold ${
                              isAnnouncement ? 'text-indigo-950 font-bold' : 'text-slate-800'
                            }`}
                          >
                            {event.title}
                          </p>
                        )}
                        <p className="truncate text-[10px] text-slate-400">{event.subject}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedDate(event.date.substring(0, 10))
                          setMonth(startOfMonth(new Date(event.date)))
                        }}
                        className="shrink-0 rounded-md border border-slate-200 px-2 py-1 text-[10px] font-semibold text-slate-600 hover:border-indigo-400 hover:bg-indigo-50 hover:text-indigo-700"
                      >
                        Buka
                      </button>
                    </div>
                  )
                })
              ) : (
                <p className="py-5 text-center text-xs text-slate-400">
                  {isAdmin
                    ? 'Belum ada agenda kegiatan mendatang.'
                    : 'Belum ada deadline tugas atau agenda pengingat mendatang.'}
                </p>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Modal Tambah Agenda / Pengingat Baru */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div
                  className={`grid h-8 w-8 place-items-center rounded-xl ${
                    isAdmin ? 'bg-indigo-50 text-indigo-600' : 'bg-blue-50 text-blue-600'
                  }`}
                >
                  {isAdmin ? <Megaphone size={16} /> : <Bell size={16} />}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-800">
                    {isAdmin ? 'Tambah Agenda & Pengumuman Sekolah' : 'Tambah Agenda / Pengingat'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    {isAdmin
                      ? 'Siarkan agenda resmi sekolah ke kalender seluruh user'
                      : 'Catat agenda belajar atau tugas pribadi'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tutup modal"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body Form */}
            <form onSubmit={handleSaveReminder} className="mt-4 space-y-3.5">
              {modalError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
                  {modalError}
                </div>
              )}

              {/* Siarkan ke Semua Pengguna (Hanya Admin) */}
              {isAdmin && (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-3 space-y-2.5">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formIsGlobal}
                      onChange={e => setFormIsGlobal(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-indigo-300 text-indigo-600 focus:ring-indigo-500"
                    />
                    <div className="text-xs">
                      <span className="font-bold text-indigo-900 block">
                        Siarkan sebagai Pengumuman Agenda Sekolah
                      </span>
                      <span className="text-[11px] text-indigo-700 leading-snug block mt-0.5">
                        Agenda ini otomatis muncul di kalender seluruh dewan guru & siswa yang dipilih.
                      </span>
                    </div>
                  </label>

                  {formIsGlobal && (
                    <div className="pt-2 border-t border-indigo-100">
                      <label className="mb-1 block text-[11px] font-semibold text-indigo-900">
                        Target Pengguna (Audiens):
                      </label>
                      <div className="flex gap-2">
                        {[
                          { id: 'all', label: 'Semua (Guru & Siswa)' },
                          { id: 'teacher', label: 'Hanya Guru' },
                          { id: 'student', label: 'Hanya Siswa' },
                        ].map(opt => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setFormAudience(opt.id as any)}
                            className={`flex-1 rounded-lg px-2 py-1.5 text-[11px] font-semibold border transition-all ${
                              formAudience === opt.id
                                ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                                : 'bg-white text-indigo-800 border-indigo-200 hover:bg-indigo-100/50'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Judul Pengingat */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Judul Agenda <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder={
                    isAdmin
                      ? 'Contoh: Jadwal Akreditasi Pusat, Rapat Pleno Dewan Guru, Libur Nasional...'
                      : 'Contoh: Diskusi Kelompok, Bimbingan LKS, Belajar Mandiri...'
                  }
                  value={formTitle}
                  onChange={e => setFormTitle(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden"
                />
              </div>

              {/* Tanggal & Waktu */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Tanggal <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={e => setFormDate(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-700">
                    Jam (Opsional)
                  </label>
                  <input
                    type="time"
                    value={formTime}
                    onChange={e => setFormTime(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 focus:border-indigo-500 focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Kategori Warna / Label */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Label Warna
                </label>
                <div className="flex items-center gap-2">
                  {(['indigo', 'blue', 'emerald', 'amber', 'purple', 'rose'] as ReminderColor[]).map(c => {
                    const active = formColor === c
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setFormColor(c)}
                        className={`flex h-7 w-7 items-center justify-center rounded-full transition-transform ${
                          colorStyles[c].dot
                        } ${active ? 'scale-110 ring-2 ring-slate-800 ring-offset-2' : 'opacity-80 hover:opacity-100'}`}
                        aria-label={`Warna ${c}`}
                      >
                        {active && <Check size={12} className="text-white" strokeWidth={3} />}
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* Catatan / Keterangan */}
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Keterangan / Informasi Detail (Opsional)
                </label>
                <textarea
                  rows={2}
                  placeholder={
                    isAdmin
                      ? 'Contoh: Mohon seluruh guru mempersiapkan berkas portofolio pembelajaran di Aula...'
                      : 'Contoh: Tambahkan catatan tugas atau perlengkapan yang harus dibawa...'
                  }
                  value={formDesc}
                  onChange={e => setFormDesc(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-hidden"
                />
              </div>

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 border-t border-slate-100 pt-3">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setIsModalOpen(false)}
                  disabled={isSubmitting}
                >
                  Batal
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  disabled={isSubmitting}
                  className={`font-semibold ${
                    isAdmin
                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                      : 'bg-blue-600 hover:bg-blue-700 text-white'
                  }`}
                >
                  {isSubmitting
                    ? 'Menyimpan...'
                    : isAdmin && formIsGlobal
                    ? 'Siarkan Pengumuman'
                    : 'Simpan Agenda'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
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
  return Array.from(
    { length: cellCount },
    (_, index) => new Date(month.getFullYear(), month.getMonth(), index - offset + 1)
  )
}

function dateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatFullDate(dateStr: string) {
  if (!dateStr) return '-'
  try {
    const parts = dateStr.split('-')
    const date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]))
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date)
  } catch {
    return dateStr
  }
}

function formatShortDate(dateStr: string) {
  if (!dateStr) return '-'
  try {
    const date = new Date(dateStr)
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
    }).format(date)
  } catch {
    return dateStr
  }
}

function formatTimeOnly(dateStr: string) {
  if (!dateStr || !dateStr.includes('T')) return null
  try {
    const date = new Date(dateStr)
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date)
  } catch {
    return null
  }
}
