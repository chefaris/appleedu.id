import { useEffect, useMemo, useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  FileQuestion,
  Plus,
  Bell,
  CheckCircle2,
  Circle,
  Trash2,
  Edit2,
  Clock,
  X,
  Calendar as CalendarIcon,
  Check,
  AlertCircle,
} from 'lucide-react'
import { Link } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge, Button, Card } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthContext'
import { assignmentApi, type Assignment } from '@/features/assignment/api'
import { quizApi, type Quiz } from '@/features/quiz/api'
import { reminderApi, type PersonalReminder, type ReminderColor } from '@/features/calendar/api'

type CalendarEvent = {
  id: string | number
  rawId?: number
  title: string
  subject: string
  date: string
  href?: string
  kind: 'Tugas' | 'Kuis' | 'Pengingat'
  time?: string | null
  color?: ReminderColor
  isCompleted?: boolean
  description?: string | null
}

const weekdays = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min']

const colorStyles: Record<
  ReminderColor,
  {
    border: string
    bg: string
    text: string
    dot: string
    badgeTone: 'blue' | 'green' | 'amber' | 'red' | 'slate'
    label: string
  }
> = {
  blue: {
    border: 'border-blue-500',
    bg: 'bg-blue-50',
    text: 'text-blue-800',
    dot: 'bg-blue-500',
    badgeTone: 'blue',
    label: 'Biru (Umum)',
  },
  emerald: {
    border: 'border-emerald-500',
    bg: 'bg-emerald-50',
    text: 'text-emerald-800',
    dot: 'bg-emerald-500',
    badgeTone: 'green',
    label: 'Hijau (Praktik / Selesai)',
  },
  amber: {
    border: 'border-amber-500',
    bg: 'bg-amber-50',
    text: 'text-amber-800',
    dot: 'bg-amber-500',
    badgeTone: 'amber',
    label: 'Kuning (Penting)',
  },
  purple: {
    border: 'border-purple-500',
    bg: 'bg-purple-50',
    text: 'text-purple-800',
    dot: 'bg-purple-500',
    badgeTone: 'slate',
    label: 'Ungu (Materi / Diskusi)',
  },
  rose: {
    border: 'border-rose-500',
    bg: 'bg-rose-50',
    text: 'text-rose-800',
    dot: 'bg-rose-500',
    badgeTone: 'red',
    label: 'Merah (Ujian / Kritis)',
  },
}

export default function Calendar() {
  const { user } = useAuth()
  const [month, setMonth] = useState(() => startOfMonth(new Date()))
  const [academicEvents, setAcademicEvents] = useState<CalendarEvent[]>([])
  const [reminders, setReminders] = useState<PersonalReminder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  // Modal & Form State
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [editingReminder, setEditingReminder] = useState<PersonalReminder | null>(null)
  const [formTitle, setFormTitle] = useState('')
  const [formTime, setFormTime] = useState('')
  const [formColor, setFormColor] = useState<ReminderColor>('blue')
  const [formDesc, setFormDesc] = useState('')
  const [savingReminder, setSavingReminder] = useState(false)
  const [formError, setFormError] = useState('')

  // Sidebar Filter Tab
  const [sidebarTab, setSidebarTab] = useState<'all' | 'academic' | 'reminders'>('all')

  // Load assignments and quizzes
  useEffect(() => {
    let active = true

    async function loadAcademicEvents() {
      setLoading(true)
      setError('')
      try {
        const [assignmentResult, quizResult] =
          user?.role === 'teacher'
            ? await Promise.all([assignmentApi.teacher.list(), quizApi.teacher.list()])
            : await Promise.all([assignmentApi.student.list(), quizApi.student.list()])

        if (!active) return

        const formattedAssignments: CalendarEvent[] = assignmentResult.data
          .filter((assignment: Assignment) => Boolean(assignment.due_at))
          .map((assignment: Assignment) => ({
            id: `assignment-${assignment.id}`,
            rawId: assignment.id,
            title: assignment.title,
            subject:
              assignment.classroom?.teaching_assignment?.subject?.name ??
              assignment.classroom?.title ??
              'Kelas',
            date: assignment.due_at!,
            href:
              user?.role === 'teacher'
                ? `/teacher/assignments/${assignment.id}`
                : `/assignments/${assignment.id}`,
            kind: 'Tugas' as const,
          }))

        const formattedQuizzes: CalendarEvent[] = quizResult.data
          .filter((quiz: Quiz) => Boolean(quiz.closes_at))
          .map((quiz: Quiz) => ({
            id: `quiz-${quiz.id}`,
            rawId: quiz.id,
            title: quiz.title,
            subject:
              quiz.classroom?.teaching_assignment?.subject?.name ??
              quiz.classroom?.title ??
              'Kelas',
            date: quiz.closes_at!,
            href: user?.role === 'teacher' ? `/teacher/quizzes/${quiz.id}` : `/quiz/${quiz.id}`,
            kind: 'Kuis' as const,
          }))

        setAcademicEvents([...formattedAssignments, ...formattedQuizzes])
      } catch (cause) {
        if (active) setError(cause instanceof Error ? cause.message : 'Gagal memuat agenda.')
      } finally {
        if (active) setLoading(false)
      }
    }

    if (user?.role === 'student' || user?.role === 'teacher') {
      void loadAcademicEvents()
    } else {
      setAcademicEvents([])
      setLoading(false)
    }

    return () => {
      active = false
    }
  }, [user?.role])

  // Load reminders
  const loadReminders = async () => {
    try {
      const result = await reminderApi.list()
      setReminders(result.data)
    } catch {
      // Ignored silently or fallback to empty
    }
  }

  useEffect(() => {
    if (user?.role === 'student' || user?.role === 'teacher') {
      void loadReminders()
    }
  }, [user?.role])

  // Combine academic events with personal reminders
  const allEvents = useMemo<CalendarEvent[]>(() => {
    const reminderEvents: CalendarEvent[] = reminders.map((r) => ({
      id: `reminder-${r.id}`,
      rawId: r.id,
      title: r.title,
      subject: r.description ? r.description : 'Pengingat Pribadi',
      date: r.reminder_time ? `${r.reminder_date}T${r.reminder_time}:00` : `${r.reminder_date}T00:00:00`,
      kind: 'Pengingat' as const,
      time: r.reminder_time,
      color: r.color,
      isCompleted: r.is_completed,
      description: r.description,
    }))

    return [...academicEvents, ...reminderEvents]
  }, [academicEvents, reminders])

  const cells = useMemo(() => monthCells(month), [month])

  const eventsByDay = useMemo(() => {
    const grouped = new Map<string, CalendarEvent[]>()
    for (const event of allEvents) {
      const key = dateKey(new Date(event.date))
      grouped.set(key, [...(grouped.get(key) ?? []), event])
    }
    return grouped
  }, [allEvents])

  const upcomingEvents = useMemo(() => {
    return allEvents
      .filter((event) => {
        if (sidebarTab === 'academic' && event.kind === 'Pengingat') return false
        if (sidebarTab === 'reminders' && event.kind !== 'Pengingat') return false
        // Filter future or today
        const eventTime = new Date(event.date).getTime()
        const todayStart = new Date().setHours(0, 0, 0, 0)
        return eventTime >= todayStart
      })
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
      .slice(0, 8)
  }, [allEvents, sidebarTab])

  function moveMonth(offset: number) {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1))
  }

  // Open modal for a specific day
  const handleSelectDate = (date: Date) => {
    setSelectedDate(date)
    setIsModalOpen(true)
    setIsFormOpen(false)
    setEditingReminder(null)
    setFormError('')
  }

  // Open form to create or edit reminder
  const handleStartCreateReminder = () => {
    setEditingReminder(null)
    setFormTitle('')
    setFormTime('')
    setFormColor('blue')
    setFormDesc('')
    setFormError('')
    setIsFormOpen(true)
  }

  const handleStartEditReminder = (reminder: PersonalReminder) => {
    setEditingReminder(reminder)
    setFormTitle(reminder.title)
    setFormTime(reminder.reminder_time ?? '')
    setFormColor(reminder.color)
    setFormDesc(reminder.description ?? '')
    setFormError('')
    setIsFormOpen(true)
  }

  // Save Reminder
  const handleSaveReminder = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!formTitle.trim()) {
      setFormError('Judul pengingat wajib diisi.')
      return
    }
    if (!selectedDate) return

    setSavingReminder(true)
    setFormError('')
    try {
      const formattedDate = dateKey(selectedDate)
      if (editingReminder) {
        await reminderApi.update(editingReminder.id, {
          title: formTitle.trim(),
          description: formDesc.trim() || null,
          reminder_date: formattedDate,
          reminder_time: formTime.trim() || null,
          color: formColor,
        })
      } else {
        await reminderApi.create({
          title: formTitle.trim(),
          description: formDesc.trim() || null,
          reminder_date: formattedDate,
          reminder_time: formTime.trim() || null,
          color: formColor,
        })
      }
      await loadReminders()
      setIsFormOpen(false)
      setEditingReminder(null)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Gagal menyimpan pengingat.')
    } finally {
      setSavingReminder(false)
    }
  }

  // Toggle Reminder completion
  const handleToggleReminder = async (id: number, currentCompleted: boolean) => {
    try {
      await reminderApi.update(id, { is_completed: !currentCompleted })
      setReminders((prev) =>
        prev.map((r) => (r.id === id ? { ...r, is_completed: !currentCompleted } : r))
      )
    } catch {
      // Revert if error
      void loadReminders()
    }
  }

  // Delete Reminder
  const handleDeleteReminder = async (id: number) => {
    if (!window.confirm('Yakin ingin menghapus pengingat ini?')) return
    try {
      await reminderApi.remove(id)
      setReminders((prev) => prev.filter((r) => r.id !== id))
    } catch {
      void loadReminders()
    }
  }

  const selectedDateKey = selectedDate ? dateKey(selectedDate) : ''
  const selectedDayEvents = selectedDateKey ? eventsByDay.get(selectedDateKey) ?? [] : []
  const selectedDayAcademic = selectedDayEvents.filter((e) => e.kind !== 'Pengingat')
  const selectedDayReminders = selectedDateKey
    ? reminders.filter((r) => r.reminder_date === selectedDateKey)
    : []

  return (
    <AppShell title="Kalender Belajar">
      <PageHeader
        eyebrow="Perencana akademik"
        title="Kalender Belajar & Agenda"
        description="Pantau deadline tugas, kuis, serta buat pengingat kegiatan mandiri dengan mengklik tanggal di kalender."
      />

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}
      {user?.role !== 'student' && user?.role !== 'teacher' && (
        <div className="mb-5 rounded-xl border border-blue-100 bg-blue-50 p-3 text-sm text-blue-800">
          Agenda kalender interaktif tersedia pada portal siswa dan guru.
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        {/* Main Calendar Card */}
        <Card className="overflow-hidden p-0 shadow-xs border border-slate-200/80">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 bg-white">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">
                Agenda Akademik & Kegiatan
              </p>
              <h2 className="mt-0.5 text-base font-bold capitalize text-slate-800">
                {new Intl.DateTimeFormat('id-ID', { month: 'long', year: 'numeric' }).format(month)}
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                size="icon"
                aria-label="Bulan sebelumnya"
                onClick={() => moveMonth(-1)}
              >
                <ChevronLeft size={16} />
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setMonth(startOfMonth(new Date()))}
              >
                Hari ini
              </Button>
              <Button
                variant="secondary"
                size="icon"
                aria-label="Bulan berikutnya"
                onClick={() => moveMonth(1)}
              >
                <ChevronRight size={16} />
              </Button>
              <Button
                variant="primary"
                size="sm"
                className="ml-2 gap-1.5"
                onClick={() => handleSelectDate(new Date())}
              >
                <Plus size={15} />
                <span>Buat Pengingat</span>
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-end border-b border-slate-100 bg-slate-50/80 px-5 py-2">
            <div className="flex flex-wrap items-center justify-end gap-3 text-[11px] font-semibold text-slate-500">
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-blue-600" /> Tugas
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-purple-600" /> Kuis
              </span>
              <span className="flex items-center gap-1">
                <span className="h-2 w-2 rounded-full bg-emerald-500" /> Pengingat
              </span>
            </div>
          </div>

          {/* Calendar Grid */}
          <div className="scrollbar-thin overflow-x-auto">
            <div className="min-w-[700px]">
              <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50/80">
                {weekdays.map((day) => (
                  <div
                    key={day}
                    className="border-r border-slate-100 px-3 py-2.5 text-center text-[10px] font-bold uppercase tracking-[.12em] text-slate-500 last:border-r-0"
                  >
                    {day}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7">
                {cells.map((day) => {
                  const key = dateKey(day)
                  const dayEvents = eventsByDay.get(key) ?? []
                  const isCurrentMonth = day.getMonth() === month.getMonth()
                  const isToday = key === dateKey(new Date())
                  const isSelected = selectedDate && key === dateKey(selectedDate)

                  return (
                    <div
                      key={key}
                      onClick={() => handleSelectDate(day)}
                      className={`group relative min-h-[116px] cursor-pointer border-b border-r border-slate-100 p-2 transition-all hover:bg-blue-50/40 last:border-r-0 ${
                        isCurrentMonth ? 'bg-white' : 'bg-slate-50/50'
                      } ${isToday ? 'bg-blue-50/30' : ''} ${
                        isSelected ? 'ring-2 ring-inset ring-blue-500 bg-blue-50/40' : ''
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={`grid h-6 w-6 place-items-center rounded-lg text-[10px] font-bold ${
                            isToday
                              ? 'bg-blue-600 text-white shadow-xs'
                              : isCurrentMonth
                              ? 'text-slate-700'
                              : 'text-slate-300'
                          }`}
                        >
                          {day.getDate()}
                        </span>
                        {/* Hover hint plus icon */}
                        <span className="rounded p-0.5 text-slate-400 opacity-0 transition-opacity group-hover:opacity-100 group-hover:text-blue-600 hover:bg-blue-100/50">
                          <Plus size={13} />
                        </span>
                      </div>

                      {/* Events badges */}
                      <div className="mt-1.5 space-y-1">
                        {dayEvents.slice(0, 3).map((event) => {
                          if (event.kind === 'Pengingat') {
                            const cStyle = colorStyles[event.color ?? 'blue']
                            return (
                              <div
                                key={event.id}
                                title={`Pengingat: ${event.title}${event.time ? ` (${event.time})` : ''}`}
                                className={`flex items-center gap-1 truncate rounded-md border-l-2 px-1.5 py-1 text-[9px] font-semibold transition-all ${
                                  event.isCompleted
                                    ? 'border-slate-300 bg-slate-100/80 text-slate-400 line-through'
                                    : `${cStyle.border} ${cStyle.bg} ${cStyle.text}`
                                }`}
                              >
                                <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${event.isCompleted ? 'bg-slate-400' : cStyle.dot}`} />
                                <span className="truncate">{event.title}</span>
                              </div>
                            )
                          }

                          return (
                            <Link
                              key={event.id}
                              to={event.href ?? '#'}
                              onClick={(e) => e.stopPropagation()}
                              title={`${event.kind}: ${event.title}`}
                              className={`block truncate rounded-md border-l-2 px-1.5 py-1 text-[9px] font-semibold transition-all ${
                                event.kind === 'Tugas'
                                  ? 'border-blue-600 bg-blue-50 text-blue-800 hover:bg-blue-100'
                                  : 'border-purple-600 bg-purple-50 text-purple-800 hover:bg-purple-100'
                              }`}
                            >
                              {event.title}
                            </Link>
                          )
                        })}
                        {dayEvents.length > 3 && (
                          <span className="block px-1 text-[9px] font-semibold text-slate-500">
                            +{dayEvents.length - 3} lainnya...
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>
          {loading && (
            <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
              Memuat data kalender...
            </p>
          )}
        </Card>

        {/* Sidebar: Upcoming Deadlines & Reminders */}
        <aside>
          <Card className="p-5 shadow-xs border border-slate-200/80">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">
                  Agenda Mendatang
                </p>
                <h2 className="mt-0.5 text-base font-bold text-slate-800">Daftar Terdekat</h2>
              </div>
              <Button
                variant="secondary"
                size="sm"
                className="gap-1 text-xs"
                onClick={() => handleSelectDate(new Date())}
              >
                <Plus size={13} />
                <span>Tambah</span>
              </Button>
            </div>

            {/* Filter Tabs */}
            <div className="mt-3 flex rounded-lg bg-slate-100 p-0.5 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setSidebarTab('all')}
                className={`flex-1 rounded-md py-1.5 transition-colors ${
                  sidebarTab === 'all'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('academic')}
                className={`flex-1 rounded-md py-1.5 transition-colors ${
                  sidebarTab === 'academic'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tugas/Kuis
              </button>
              <button
                type="button"
                onClick={() => setSidebarTab('reminders')}
                className={`flex-1 rounded-md py-1.5 transition-colors ${
                  sidebarTab === 'reminders'
                    ? 'bg-white text-blue-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Pengingat
              </button>
            </div>

            <div className="mt-3 divide-y divide-slate-100">
              {loading ? (
                [1, 2, 3].map((item) => (
                  <div key={item} className="h-16 animate-pulse border-b border-slate-100" />
                ))
              ) : upcomingEvents.length ? (
                upcomingEvents.map((event) => {
                  if (event.kind === 'Pengingat') {
                    const cStyle = colorStyles[event.color ?? 'blue']
                    return (
                      <div key={event.id} className="group flex items-start gap-2.5 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggleReminder(event.rawId!, !!event.isCompleted)}
                          className="mt-0.5 shrink-0 text-slate-400 hover:text-emerald-600 transition-colors"
                          title={event.isCompleted ? 'Tandai belum selesai' : 'Tandai selesai'}
                        >
                          {event.isCompleted ? (
                            <CheckCircle2 size={16} className="text-emerald-600" />
                          ) : (
                            <Circle size={16} />
                          )}
                        </button>
                        <div
                          className="min-w-0 flex-1 cursor-pointer"
                          onClick={() => handleSelectDate(new Date(event.date))}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[10px] font-semibold text-slate-500">
                              {formatDate(event.date)}
                            </span>
                            <Badge tone={cStyle.badgeTone}>Pengingat</Badge>
                          </div>
                          <b
                            className={`mt-0.5 block truncate text-xs font-semibold ${
                              event.isCompleted ? 'text-slate-400 line-through' : 'text-slate-800'
                            }`}
                          >
                            {event.title}
                          </b>
                          {event.time && (
                            <span className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-400 font-medium">
                              <Clock size={11} />
                              {event.time} WIB
                            </span>
                          )}
                        </div>
                      </div>
                    )
                  }

                  return (
                    <Link
                      key={event.id}
                      to={event.href ?? '#'}
                      className="block py-3 hover:bg-slate-50/60 px-1 rounded-lg transition-colors"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[10px] font-semibold text-blue-700">
                          {formatDate(event.date)}
                        </p>
                        <Badge tone={event.kind === 'Tugas' ? 'blue' : 'slate'}>
                          {event.kind}
                        </Badge>
                      </div>
                      <b className="mt-1 block text-xs font-semibold text-slate-800 truncate">
                        {event.title}
                      </b>
                      <span className="mt-0.5 block text-[11px] text-slate-400 truncate">
                        {event.subject}
                      </span>
                    </Link>
                  )
                })
              ) : (
                <div className="py-8 text-center text-xs text-slate-400">
                  <Bell size={24} className="mx-auto mb-2 text-slate-300" />
                  Belum ada agenda mendatang.
                </div>
              )}
            </div>
          </Card>
        </aside>
      </div>

      {/* MODAL: DETAIL AGENDA & BUAT PENGINGAT TANGGAL */}
      {isModalOpen && selectedDate && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-xs overflow-y-auto"
        >
          <div className="w-full max-w-xl rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-100 text-blue-700">
                  <CalendarIcon size={20} />
                </div>
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-[.12em] text-slate-400">
                    Agenda & Pengingat Tanggal
                  </p>
                  <h3 className="text-base font-bold text-slate-800">
                    {formatFullDate(selectedDate)}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="max-h-[70vh] overflow-y-auto p-5 space-y-6">
              {/* Section 1: Academic Deadlines (Tugas & Kuis) */}
              {selectedDayAcademic.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                    <ClipboardList size={14} className="text-blue-600" />
                    Tenggat Tugas & Kuis Kelas
                  </h4>
                  <div className="space-y-2">
                    {selectedDayAcademic.map((item) => (
                      <Link
                        key={item.id}
                        to={item.href ?? '#'}
                        className="flex items-center justify-between rounded-xl border border-slate-200/90 bg-slate-50/50 p-3 hover:border-blue-300 hover:bg-blue-50/40 transition group"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <Badge tone={item.kind === 'Tugas' ? 'blue' : 'slate'}>
                              {item.kind}
                            </Badge>
                            <span className="text-[11px] text-slate-500 font-medium">
                              {item.subject}
                            </span>
                          </div>
                          <p className="mt-1 text-sm font-semibold text-slate-800 group-hover:text-blue-600 truncate">
                            {item.title}
                          </p>
                        </div>
                        <span className="text-xs font-semibold text-blue-600 shrink-0 ml-3">
                          Buka &rarr;
                        </span>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Section 2: Personal Reminders List */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Bell size={14} className="text-amber-500" />
                    Pengingat Pribadi ({selectedDayReminders.length})
                  </h4>
                  {!isFormOpen && (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={handleStartCreateReminder}
                      className="gap-1 text-xs"
                    >
                      <Plus size={14} />
                      <span>Tambah Pengingat</span>
                    </Button>
                  )}
                </div>

                {selectedDayReminders.length > 0 ? (
                  <div className="space-y-2">
                    {selectedDayReminders.map((reminder) => {
                      const cStyle = colorStyles[reminder.color ?? 'blue']
                      return (
                        <div
                          key={reminder.id}
                          className={`flex items-start justify-between rounded-xl border p-3.5 transition-all ${
                            reminder.is_completed
                              ? 'border-slate-200 bg-slate-50/60 opacity-75'
                              : `${cStyle.border} ${cStyle.bg}`
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0 flex-1">
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleReminder(reminder.id, reminder.is_completed)
                              }
                              className="mt-0.5 shrink-0 text-slate-400 hover:text-emerald-600 transition"
                            >
                              {reminder.is_completed ? (
                                <CheckCircle2 size={18} className="text-emerald-600" />
                              ) : (
                                <Circle size={18} />
                              )}
                            </button>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`text-sm font-semibold ${
                                    reminder.is_completed
                                      ? 'text-slate-500 line-through'
                                      : 'text-slate-900'
                                  }`}
                                >
                                  {reminder.title}
                                </span>
                                {reminder.reminder_time && (
                                  <span className="flex items-center gap-1 rounded-md bg-white/80 px-2 py-0.5 text-[11px] font-semibold text-slate-600 shadow-2xs">
                                    <Clock size={11} />
                                    {reminder.reminder_time} WIB
                                  </span>
                                )}
                              </div>
                              {reminder.description && (
                                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                                  {reminder.description}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0 ml-3">
                            <button
                              type="button"
                              onClick={() => handleStartEditReminder(reminder)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-blue-600 transition"
                              title="Edit Pengingat"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteReminder(reminder.id)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-red-600 transition"
                              title="Hapus Pengingat"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                ) : !isFormOpen ? (
                  <div className="rounded-xl border border-dashed border-slate-200 py-6 text-center text-xs text-slate-400">
                    Belum ada pengingat pada tanggal ini. Klik tombol Tambah di atas untuk membuat catatan pengingat.
                  </div>
                ) : null}
              </div>

              {/* Section 3: Add / Edit Form */}
              {isFormOpen && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/40 p-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-blue-800 mb-3 flex items-center gap-1.5">
                    {editingReminder ? <Edit2 size={14} /> : <Plus size={14} />}
                    {editingReminder ? 'Edit Pengingat' : 'Buat Pengingat Baru'}
                  </h4>

                  {formError && (
                    <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-2 text-xs text-red-600 flex items-center gap-1.5">
                      <AlertCircle size={14} />
                      {formError}
                    </div>
                  )}

                  <form onSubmit={handleSaveReminder} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Judul Pengingat <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={formTitle}
                        onChange={(e) => setFormTitle(e.target.value)}
                        placeholder="Contoh: Bimbingan Lab Komputer / Belajar SQL 3NF"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-hidden"
                        autoFocus
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Waktu / Jam (Opsional)
                        </label>
                        <input
                          type="time"
                          value={formTime}
                          onChange={(e) => setFormTime(e.target.value)}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-hidden"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          Warna Label
                        </label>
                        <div className="flex items-center gap-2 pt-1">
                          {(['blue', 'emerald', 'purple', 'amber', 'rose'] as ReminderColor[]).map(
                            (c) => (
                              <button
                                key={c}
                                type="button"
                                onClick={() => setFormColor(c)}
                                title={colorStyles[c].label}
                                className={`h-7 w-7 rounded-full transition-all flex items-center justify-center ${
                                  colorStyles[c].dot
                                } ${
                                  formColor === c
                                    ? 'ring-2 ring-offset-2 ring-blue-600 scale-110'
                                    : 'opacity-70 hover:opacity-100'
                                }`}
                              >
                                {formColor === c && <Check size={14} className="text-white" />}
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Catatan / Detail (Opsional)
                      </label>
                      <textarea
                        rows={2}
                        value={formDesc}
                        onChange={(e) => setFormDesc(e.target.value)}
                        placeholder="Tuliskan keterangan detail atau persiapan kegiatan..."
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-hidden"
                      />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => setIsFormOpen(false)}
                      >
                        Batal
                      </Button>
                      <Button type="submit" variant="primary" size="sm" disabled={savingReminder}>
                        {savingReminder ? 'Menyimpan...' : 'Simpan Pengingat'}
                      </Button>
                    </div>
                  </form>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="border-t border-slate-100 bg-slate-50 px-5 py-3 flex justify-end">
              <Button variant="secondary" size="sm" onClick={() => setIsModalOpen(false)}>
                Tutup
              </Button>
            </div>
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

function formatDate(value: string) {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(value))
}

function formatFullDate(date: Date) {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}
