import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Building,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Edit2,
  FileSpreadsheet,
  Filter,
  GraduationCap,
  LayoutGrid,
  List,
  Plus,
  Printer,
  RefreshCw,
  Sparkles,
  Table as TableIcon,
  Trash2,
  User,
  UserCheck,
  X,
  Zap,
} from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import { Badge, Button, Card } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthContext'
import {
  scheduleApi,
  type ClassScheduleItem,
  type CreateSchedulePayload,
  type DayOfWeek,
  type ScheduleOptions,
} from '@/features/schedule/api'
import { ScheduleImportModal } from '@/features/schedule/ScheduleImportModal'
import { SchedulePrintModal, type PrintSignatureConfig } from '@/features/schedule/SchedulePrintModal'

const DAYS: { key: DayOfWeek; label: string; short: string }[] = [
  { key: 1, label: 'Senin', short: 'Sen' },
  { key: 2, label: 'Selasa', short: 'Sel' },
  { key: 3, label: 'Rabu', short: 'Rab' },
  { key: 4, label: 'Kamis', short: 'Kam' },
  { key: 5, label: 'Jumat', short: 'Jum' },
  { key: 6, label: 'Sabtu', short: 'Sab' },
]

// Preset slot jam pelajaran standar sekolah
const TIME_PRESETS = [
  { label: 'JP 1', start: '07:15', end: '08:45' },
  { label: 'JP 2', start: '08:45', end: '10:15' },
  { label: 'JP 3', start: '10:30', end: '12:00' },
  { label: 'JP 4', start: '12:30', end: '14:00' },
  { label: 'JP 5', start: '14:00', end: '15:30' },
]

const ROOM_PRESETS = [
  'R. Teori 1',
  'R. Teori 2',
  'Lab Komputer 1',
  'Lab Komputer 2',
  'Lab Multimedia',
  'Bengkel RPL',
]

export default function ClassSchedules() {
  const { user } = useAuth()
  const role = user?.role || 'student'
  const isAdmin = role === 'admin'

  const [schedules, setSchedules] = useState<ClassScheduleItem[]>([])
  const [options, setOptions] = useState<ScheduleOptions>({
    class_groups: [],
    subjects: [],
    teachers: [],
    teaching_assignments: [],
  })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  // Current day index (1 = Senin, ..., 7 = Minggu)
  const currentDayOfWeek = useMemo(() => {
    const day = new Date().getDay()
    return (day === 0 ? 1 : day) as DayOfWeek
  }, [])

  // View States: 'day_tabs' (Simple compact day card) vs 'matrix' (One-screen weekly table)
  const [viewMode, setViewMode] = useState<'day_tabs' | 'matrix'>('day_tabs')
  const [activeDayTab, setActiveDayTab] = useState<DayOfWeek>(currentDayOfWeek <= 6 ? currentDayOfWeek : 1)

  // Filters
  const [selectedClassId, setSelectedClassId] = useState<string>('')
  const [selectedTeacherId, setSelectedTeacherId] = useState<string>('')

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [isImportModalOpen, setIsImportModalOpen] = useState(false)
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false)
  const [printOrientation, setPrintOrientation] = useState<'landscape' | 'portrait'>('landscape')
  const [printFormat, setPrintFormat] = useState<'matrix' | 'daily'>('matrix')
  const [printIncludeSignatures, setPrintIncludeSignatures] = useState(true)
  const [editingItem, setEditingItem] = useState<ClassScheduleItem | null>(null)
  const [modalForm, setModalForm] = useState<CreateSchedulePayload>({
    class_group_id: 0,
    subject_id: 0,
    teacher_id: 0,
    day_of_week: 1,
    start_time: '07:15',
    end_time: '08:45',
    room: 'Lab Komputer 1',
    notes: '',
  })
  const [modalSubmitting, setModalSubmitting] = useState(false)
  const [modalError, setModalError] = useState<string | null>(null)
  const [saveSuccessToast, setSaveSuccessToast] = useState<string | null>(null)

  // Delete State
  const [deletingId, setDeletingId] = useState<number | null>(null)

  // Load options once for Admin and Teacher
  useEffect(() => {
    if (role === 'admin' || role === 'teacher') {
      scheduleApi
        .options()
        .then((res) => {
          setOptions(res.data)
          if (res.data.class_groups.length > 0 && !selectedClassId) {
            setSelectedClassId(String(res.data.class_groups[0].id))
          }
        })
        .catch((err) => console.error('Failed to load schedule options:', err))
    }
  }, [role])

  // Load schedules
  const fetchSchedules = async () => {
    setLoading(true)
    setError(null)
    try {
      const params: any = {}
      if (role === 'admin') {
        if (selectedClassId) params.class_group_id = selectedClassId
        if (selectedTeacherId) params.teacher_id = selectedTeacherId
      } else if (role === 'teacher') {
        if (selectedClassId) {
          params.class_group_id = selectedClassId
          params.view_all = true
        }
      }
      const res = await scheduleApi.list(params)
      setSchedules(res.data || [])
    } catch (err: any) {
      console.error('Failed to fetch schedules:', err)
      setError(err?.message || 'Gagal memuat jadwal pelajaran.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSchedules()
  }, [selectedClassId, selectedTeacherId, role])

  // Group schedules by day
  const schedulesByDay = useMemo(() => {
    const map = new Map<DayOfWeek, ClassScheduleItem[]>()
    for (const d of DAYS) {
      map.set(d.key, [])
    }
    for (const item of schedules) {
      const arr = map.get(item.day_of_week) || []
      arr.push(item)
      map.set(item.day_of_week, arr)
    }
    for (const [, list] of map.entries()) {
      list.sort((a, b) => a.start_time.localeCompare(b.start_time))
    }
    return map
  }, [schedules])

  const selectedClassGroupName = useMemo(() => {
    if (role === 'student' && schedules.length > 0) {
      return schedules[0]?.class_group?.name || 'Kelas Siswa'
    }
    const found = options.class_groups.find((c) => String(c.id) === selectedClassId)
    return found ? found.name : 'Rombel Terpilih'
  }, [options.class_groups, selectedClassId, role, schedules])

  const selectedClassGroup = useMemo(() => {
    return options.class_groups.find((c) => String(c.id) === selectedClassId) || options.class_groups[0]
  }, [options.class_groups, selectedClassId])

  const defaultHomeroomTeacherName = selectedClassGroup?.homeroom_teacher?.name || 'Rian Hidayat, S.Kom., M.T.'
  const defaultHomeroomTeacherNip =
    selectedClassGroup?.homeroom_teacher?.teacher_profile?.employee_no || '19880924 201502 1 004'

  const [signatureConfig, setSignatureConfig] = useState<PrintSignatureConfig>(() => {
    try {
      const saved = localStorage.getItem('appleedu_schedule_print_sig')
      if (saved) return JSON.parse(saved)
    } catch {
      // ignore
    }
    return {
      city: 'Bandung',
      principalName: 'Drs. H. Ahmad Fauzi, M.Pd.',
      principalNip: '19740512 199903 1 002',
      homeroomName: 'Rian Hidayat, S.Kom., M.T.',
      homeroomNip: '19880924 201502 1 004',
    }
  })

  // Sync homeroom teacher when selected class group changes if assigned in database
  useEffect(() => {
    if (selectedClassGroup?.homeroom_teacher?.name) {
      setSignatureConfig((prev) => ({
        ...prev,
        homeroomName: selectedClassGroup.homeroom_teacher!.name,
        homeroomNip: selectedClassGroup.homeroom_teacher!.teacher_profile?.employee_no || prev.homeroomNip,
      }))
    }
  }, [selectedClassGroup])

  // Open Create Modal (Allows pre-filling day & time slots)
  const handleOpenCreate = (day?: DayOfWeek, start?: string, end?: string) => {
    setEditingItem(null)
    const targetClassId = selectedClassId ? Number(selectedClassId) : options.class_groups[0]?.id || 0
    const targetSubjectId = options.subjects[0]?.id || 0

    // Auto-match teacher if teaching assignment exists
    let matchedTeacherId = options.teachers[0]?.id || 0
    if (options.teaching_assignments) {
      const ta = options.teaching_assignments.find(
        (item) => item.class_group_id === targetClassId && item.subject_id === targetSubjectId
      )
      if (ta) matchedTeacherId = ta.teacher_id
    }

    setModalForm({
      class_group_id: targetClassId,
      subject_id: targetSubjectId,
      teacher_id: matchedTeacherId,
      day_of_week: day || activeDayTab,
      start_time: start || '07:15',
      end_time: end || '08:45',
      room: 'R. Teori 1',
      notes: '',
    })
    setModalError(null)
    setIsModalOpen(true)
  }

  // Open Edit Modal
  const handleOpenEdit = (item: ClassScheduleItem) => {
    setEditingItem(item)
    setModalForm({
      class_group_id: item.class_group_id,
      subject_id: item.subject_id,
      teacher_id: item.teacher_id,
      day_of_week: item.day_of_week,
      start_time: item.start_time,
      end_time: item.end_time,
      room: item.room || '',
      notes: item.notes || '',
    })
    setModalError(null)
    setIsModalOpen(true)
  }

  // Duplicate Schedule (Admin Quick-Action)
  const handleDuplicate = (item: ClassScheduleItem) => {
    setEditingItem(null)
    // Otomatis geser ke slot jam berikutnya jika ada
    const currentIndex = TIME_PRESETS.findIndex((p) => p.start === item.start_time)
    const nextPreset = currentIndex !== -1 && currentIndex < TIME_PRESETS.length - 1 ? TIME_PRESETS[currentIndex + 1] : null

    setModalForm({
      class_group_id: item.class_group_id,
      subject_id: item.subject_id,
      teacher_id: item.teacher_id,
      day_of_week: item.day_of_week,
      start_time: nextPreset ? nextPreset.start : item.end_time,
      end_time: nextPreset ? nextPreset.end : '10:00',
      room: item.room || '',
      notes: item.notes || '',
    })
    setModalError(null)
    setIsModalOpen(true)
  }

  // Auto-fill teacher when subject changes in modal
  const handleSubjectChange = (subjectId: number) => {
    let matchedTeacherId = modalForm.teacher_id
    if (options.teaching_assignments) {
      const match = options.teaching_assignments.find(
        (ta) => ta.class_group_id === modalForm.class_group_id && ta.subject_id === subjectId
      )
      if (match) {
        matchedTeacherId = match.teacher_id
      }
    }
    setModalForm((prev) => ({
      ...prev,
      subject_id: subjectId,
      teacher_id: matchedTeacherId,
    }))
  }

  // Submit Modal (Standard Save & Close)
  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault()
    setModalSubmitting(true)
    setModalError(null)
    try {
      if (editingItem) {
        await scheduleApi.update(editingItem.id, modalForm)
      } else {
        await scheduleApi.create(modalForm)
      }
      setIsModalOpen(false)
      await fetchSchedules()
    } catch (err: any) {
      console.error('Failed to save schedule:', err)
      setModalError(err?.message || 'Terjadi kesalahan saat menyimpan jadwal.')
    } finally {
      setModalSubmitting(false)
    }
  }

  // Save & Add Next Slot (Cepat untuk Admin)
  const handleSaveAndAddNext = async (e: React.FormEvent) => {
    e.preventDefault()
    setModalSubmitting(true)
    setModalError(null)
    try {
      await scheduleApi.create(modalForm)
      await fetchSchedules()

      // Geser waktu ke slot jam berikutnya secara otomatis
      const currentIndex = TIME_PRESETS.findIndex((p) => p.start === modalForm.start_time)
      const nextPreset = currentIndex !== -1 && currentIndex < TIME_PRESETS.length - 1 ? TIME_PRESETS[currentIndex + 1] : null

      setModalForm((prev) => ({
        ...prev,
        start_time: nextPreset ? nextPreset.start : prev.end_time,
        end_time: nextPreset ? nextPreset.end : '10:00',
        notes: '',
      }))

      setSaveSuccessToast('Jadwal tersimpan! Form siap untuk slot jam berikutnya.')
      setTimeout(() => setSaveSuccessToast(null), 3000)
    } catch (err: any) {
      console.error('Failed to save schedule:', err)
      setModalError(err?.message || 'Terjadi kesalahan saat menyimpan jadwal.')
    } finally {
      setModalSubmitting(false)
    }
  }

  // Handle Delete
  const handleDelete = async (id: number) => {
    if (!window.confirm('Hapus slot jadwal pelajaran ini?')) return
    setDeletingId(id)
    try {
      await scheduleApi.remove(id)
      await fetchSchedules()
    } catch (err: any) {
      alert(err?.message || 'Gagal menghapus jadwal.')
    } finally {
      setDeletingId(null)
    }
  }

  // Print schedule modal trigger
  const handlePrint = () => {
    setIsPrintModalOpen(true)
  }

  const currentDateFormatted = useMemo(() => {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(new Date())
  }, [])

  // Active day schedules list for Day Tab View
  const activeDaySchedules = useMemo(() => {
    return schedulesByDay.get(activeDayTab) || []
  }, [schedulesByDay, activeDayTab])

  // Total weekly hours
  const totalWeeklySchedules = schedules.length

  return (
    <AppShell title="Jadwal Pelajaran">
      {/* Interactive Screen View (Hidden during printing) */}
      <div className="print:hidden">
        {/* ============================================================== */}
        {/* UNIFIED MODERN COMMAND BAR (Enterprise Header & Toolbar)       */}
        {/* ============================================================== */}
        <div className="mb-5 space-y-3">
          {/* Top Row: Title, Role Badge, and Neatly Aligned Action Controls */}
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            {/* Left: Page Title & Meta Information */}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                  Jadwal Pelajaran
                </h1>
                <Badge tone="blue" className="px-2 py-0.5 text-[11px] font-semibold">
                  {role === 'admin'
                    ? 'Kelola Jadwal Sekolah'
                    : role === 'teacher'
                    ? 'Jadwal Mengajar'
                    : `Rombel ${selectedClassGroupName}`}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-slate-500 flex flex-wrap items-center gap-2">
                <span>Tahun Pelajaran 2026/2027</span>
                <span className="text-slate-300">•</span>
                <span>Semester Ganjil</span>
                <span className="text-slate-300">•</span>
                <span className="font-semibold text-slate-700">{totalWeeklySchedules} Jam Pelajaran Terjadwal</span>
              </p>
            </div>

            {/* Right: Unified Action Controls (All buttons cleanly grouped in 1 row) */}
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {/* View Mode Switcher */}
              <div className="inline-flex rounded-xl border border-slate-200/90 bg-slate-100/80 p-0.5 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setViewMode('day_tabs')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    viewMode === 'day_tabs'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <List size={13} />
                  <span>Per Hari</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('matrix')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                    viewMode === 'matrix'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <TableIcon size={13} />
                  <span>Matriks (1 Layar)</span>
                </button>
              </div>

              <div className="h-5 w-px bg-slate-200 hidden sm:block mx-0.5" />

              <Button
                variant="secondary"
                size="sm"
                onClick={handlePrint}
                className="gap-1.5 text-xs bg-white text-slate-700 border-slate-200 hover:bg-slate-50 shadow-2xs"
              >
                <Printer size={14} />
                <span>Cetak</span>
              </Button>

              {isAdmin && (
                <>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setIsImportModalOpen(true)}
                    className="gap-1.5 text-xs bg-white text-slate-700 border-slate-200 hover:bg-slate-50 shadow-2xs"
                  >
                    <FileSpreadsheet size={14} className="text-emerald-600" />
                    <span>Impor Excel</span>
                  </Button>

                  <Button
                    size="sm"
                    onClick={() => handleOpenCreate()}
                    className="gap-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white shadow-xs font-semibold"
                  >
                    <Plus size={15} />
                    <span>Tambah Jadwal</span>
                  </Button>
                </>
              )}

              <Button
                variant="secondary"
                size="sm"
                onClick={fetchSchedules}
                disabled={loading}
                className="bg-white border-slate-200 hover:bg-slate-50 text-slate-600 shadow-2xs px-2"
                title="Segarkan Jadwal"
              >
                <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
              </Button>
            </div>
          </div>

          {/* Integrated Filter Bar: Compact, Sleek, Inline with Class Metadata */}
          <div className="rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
            {/* Left: Class & Teacher Selectors with clean icon chips */}
            <div className="flex flex-wrap items-center gap-2.5">
              {(role === 'admin' || role === 'teacher') && (
                <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1 text-xs">
                  <GraduationCap size={14} className="text-blue-600 shrink-0" />
                  <span className="font-semibold text-slate-600 text-[11px]">Rombel:</span>
                  <select
                    value={selectedClassId}
                    onChange={(e) => {
                      setSelectedClassId(e.target.value)
                      setSelectedTeacherId('')
                    }}
                    className="bg-transparent font-bold text-slate-900 border-none outline-none cursor-pointer text-xs pr-1 focus:ring-0"
                  >
                    {role === 'teacher' && <option value="">Jadwal Saya (Semua Rombel)</option>}
                    {options.class_groups.map((cg) => (
                      <option key={cg.id} value={cg.id}>
                        {cg.name} (Tingkat {cg.grade_level})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {isAdmin && (
                <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1 text-xs">
                  <User size={14} className="text-slate-500 shrink-0" />
                  <span className="font-semibold text-slate-600 text-[11px]">Guru:</span>
                  <select
                    value={selectedTeacherId}
                    onChange={(e) => {
                      setSelectedTeacherId(e.target.value)
                      if (e.target.value) setSelectedClassId('')
                    }}
                    className="bg-transparent font-medium text-slate-900 border-none outline-none cursor-pointer text-xs pr-1 focus:ring-0"
                  >
                    <option value="">Semua Guru Pengampu</option>
                    {options.teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {selectedClassGroup?.homeroom_teacher && (
                <div className="hidden md:inline-flex items-center gap-1.5 text-xs bg-emerald-50/70 border border-emerald-200/70 text-emerald-800 px-2.5 py-1 rounded-lg">
                  <UserCheck size={13} className="text-emerald-600 shrink-0" />
                  <span className="text-[11px]">Wali Kelas:</span>
                  <span className="font-bold">{selectedClassGroup.homeroom_teacher.name}</span>
                </div>
              )}
            </div>

            {/* Right: Quick Stats Info */}
            <div className="flex items-center gap-2.5 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
                <Calendar size={13} className="text-blue-600" />
                {totalWeeklySchedules} Jam Pelajaran
              </span>
              <span className="text-slate-300">•</span>
              <span className="font-bold text-slate-900">{selectedClassGroupName}</span>
            </div>
          </div>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
            <AlertCircle size={15} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* ============================================================== */}
        {/* MODE 1: DAY TABS (Simple, Padat, Underline Segmented Tabs)     */}
        {/* ============================================================== */}
        {viewMode === 'day_tabs' && (
          <Card className="p-0 border-slate-200 bg-white shadow-2xs overflow-hidden">
            {/* Modern Underline Tab Bar */}
            <div className="border-b border-slate-200 bg-slate-50/70 px-4 pt-2">
              <div className="flex items-center gap-1 sm:gap-2 overflow-x-auto [&::-webkit-scrollbar]:hidden [-ms-overflow-style:none] [scrollbar-width:none]">
                {DAYS.map((d) => {
                  const count = (schedulesByDay.get(d.key) || []).length
                  const isActive = activeDayTab === d.key
                  const isToday = d.key === currentDayOfWeek

                  return (
                    <button
                      key={d.key}
                      type="button"
                      onClick={() => setActiveDayTab(d.key)}
                      className={`group relative flex items-center gap-2 py-3 px-3 sm:px-4 text-xs font-semibold transition border-b-2 -mb-[1px] shrink-0 ${
                        isActive
                          ? 'border-blue-600 text-blue-600 font-bold bg-white rounded-t-xl shadow-2xs'
                          : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100/60 rounded-t-xl'
                      }`}
                    >
                      <span>Hari {d.label}</span>
                      {isToday && (
                        <span className="rounded-full bg-amber-100 text-amber-800 border border-amber-300 px-1.5 py-0.2 text-[9px] font-bold">
                          Hari Ini
                        </span>
                      )}
                      <span
                        className={`rounded-full px-1.5 py-0.2 text-[10px] font-medium transition ${
                          isActive
                            ? 'bg-blue-50 text-blue-700 font-bold border border-blue-200'
                            : 'bg-slate-200/80 text-slate-600 group-hover:bg-slate-200'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Active Day Content: Simple, Compact Timeline List */}
            <div className="p-5">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-slate-900 text-base">
                    Jadwal Hari {DAYS.find((d) => d.key === activeDayTab)?.label}
                  </h3>
                  <span className="text-xs text-slate-400">({selectedClassGroupName})</span>
                </div>

                {isAdmin && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleOpenCreate(activeDayTab)}
                    className="gap-1.5 text-xs text-blue-700 border-blue-200 hover:bg-blue-50"
                  >
                    <Plus size={14} />
                    Tambah Mapel di Hari {DAYS.find((d) => d.key === activeDayTab)?.label}
                  </Button>
                )}
              </div>

              {loading ? (
                <div className="space-y-3 py-4">
                  {[1, 2, 3].map((n) => (
                    <div key={n} className="h-16 animate-pulse rounded-xl bg-slate-100" />
                  ))}
                </div>
              ) : activeDaySchedules.length === 0 ? (
                <div className="py-12 text-center">
                  <Calendar className="mx-auto h-10 w-10 text-slate-300" />
                  <p className="mt-2 text-sm font-semibold text-slate-700">Tidak ada jadwal kegiatan belajar</p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Hari {DAYS.find((d) => d.key === activeDayTab)?.label} belum memiliki mata pelajaran terjadwal.
                  </p>
                  {isAdmin && (
                    <Button
                      size="sm"
                      onClick={() => handleOpenCreate(activeDayTab)}
                      className="mt-4 gap-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white"
                    >
                      <Plus size={14} />
                      Tambah Jadwal Sekarang
                    </Button>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {activeDaySchedules.map((item, idx) => (
                    <div
                      key={item.id}
                      className="group flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 hover:border-blue-300 hover:shadow-xs transition-all"
                    >
                      {/* Time Slot Badge & Subject Info */}
                      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-xs font-bold text-blue-700 border border-blue-100">
                          JP {idx + 1}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="font-bold text-slate-900 text-sm">
                              {item.subject?.name || 'Mata Pelajaran'}
                            </h4>
                            <span className="font-mono text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                              {item.start_time} - {item.end_time}
                            </span>
                            {item.room && (
                              <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-700">
                                <Building size={11} />
                                {item.room}
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                              <User size={12} className="text-slate-400" />
                              {item.teacher?.name || 'Guru Pengampu'}
                            </span>
                            {item.class_group && (
                              <span className="inline-flex items-center gap-1 text-slate-500">
                                <GraduationCap size={12} />
                                {item.class_group.name}
                              </span>
                            )}
                            {item.notes && <span className="text-slate-400 italic">“{item.notes}”</span>}
                          </div>
                        </div>
                      </div>

                      {/* Admin Action Buttons (Edit, Duplicate, Delete) */}
                      {isAdmin && (
                        <div className="flex items-center justify-end gap-1.5 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                          <button
                            type="button"
                            onClick={() => handleDuplicate(item)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-blue-700 transition"
                            title="Salin / Gandakan Jadwal ke Jam/Hari Lain"
                          >
                            <Copy size={13} className="text-slate-400" />
                            <span className="hidden md:inline">Duplikasi</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleOpenEdit(item)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-blue-600 transition"
                            title="Edit Jadwal"
                          >
                            <Edit2 size={14} />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(item.id)}
                            disabled={deletingId === item.id}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition"
                            title="Hapus Jadwal"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        )}

      {/* ============================================================== */}
      {/* MODE 2: WEEKLY MATRIX TABLE (1 Layar Penuh, Standar Sekolah)   */}
      {/* ============================================================== */}
      {viewMode === 'matrix' && (
        <Card className="p-0 border-slate-200 bg-white shadow-2xs overflow-hidden">
          <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Matriks Jadwal Mingguan (1 Layar)
              </h3>
              <p className="text-xs text-slate-500">
                Format standar kurikulum: Kolom Hari Senin s/d Sabtu. Klik tombol `+` pada slot kosong untuk input langsung.
              </p>
            </div>
            <span className="text-xs font-bold text-slate-700 bg-white border border-slate-200 px-2.5 py-1 rounded-lg">
              {selectedClassGroupName}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-100/70 text-slate-700 font-bold">
                  <th className="py-3 px-3 w-28 text-center border-r border-slate-200">Slot Jam</th>
                  {DAYS.map((d) => (
                    <th
                      key={d.key}
                      className={`py-3 px-3 min-w-[155px] text-center border-r border-slate-200 last:border-r-0 ${
                        d.key === currentDayOfWeek ? 'bg-amber-100/50 text-amber-900 font-extrabold' : ''
                      }`}
                    >
                      <div className="flex items-center justify-center gap-1.5">
                        <span>{d.label}</span>
                        {d.key === currentDayOfWeek && (
                          <span className="rounded bg-amber-500 px-1 py-0.2 text-[9px] text-white font-bold">
                            Hari Ini
                          </span>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {TIME_PRESETS.map((preset, pIdx) => (
                  <tr key={preset.label} className="hover:bg-slate-50/50">
                    {/* Time Column */}
                    <td className="py-2.5 px-3 text-center bg-slate-50/80 border-r border-slate-200 font-mono font-semibold text-slate-700">
                      <div className="font-bold text-blue-700 text-xs">{preset.label}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {preset.start} - {preset.end}
                      </div>
                    </td>

                    {/* Day Columns */}
                    {DAYS.map((d) => {
                      const dayList = schedulesByDay.get(d.key) || []
                      // Find schedule matching this time slot
                      const matchedItem = dayList.find(
                        (item) => item.start_time <= preset.start && item.end_time >= preset.end
                      ) || dayList[pIdx] // Fallback match if hours slightly differ

                      return (
                        <td
                          key={d.key}
                          className={`py-2 px-2 border-r border-slate-200 last:border-r-0 align-top ${
                            d.key === currentDayOfWeek ? 'bg-amber-50/20' : ''
                          }`}
                        >
                          {matchedItem ? (
                            <div className="group relative rounded-xl border border-slate-200 bg-white p-2.5 shadow-2xs hover:border-blue-300 transition-all">
                              <p className="font-bold text-slate-900 leading-tight truncate" title={matchedItem.subject?.name}>
                                {matchedItem.subject?.name}
                              </p>
                              <p className="text-[11px] text-slate-600 truncate mt-1" title={matchedItem.teacher?.name}>
                                {matchedItem.teacher?.name}
                              </p>
                              <div className="mt-1 flex items-center justify-between text-[10px] text-slate-500">
                                <span className="font-mono text-blue-700">{matchedItem.start_time}-{matchedItem.end_time}</span>
                                {matchedItem.room && <span className="truncate max-w-[65px] bg-slate-100 px-1 py-0.2 rounded text-[9px]">{matchedItem.room}</span>}
                              </div>

                              {/* Admin quick actions on hover */}
                              {isAdmin && (
                                <div className="mt-1.5 flex items-center justify-end gap-1 pt-1 border-t border-slate-100">
                                  <button
                                    type="button"
                                    onClick={() => handleDuplicate(matchedItem)}
                                    className="p-1 text-slate-400 hover:text-blue-600"
                                    title="Duplikasi Jadwal"
                                  >
                                    <Copy size={11} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleOpenEdit(matchedItem)}
                                    className="p-1 text-slate-400 hover:text-blue-600"
                                    title="Edit"
                                  >
                                    <Edit2 size={11} />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(matchedItem.id)}
                                    className="p-1 text-slate-400 hover:text-red-600"
                                    title="Hapus"
                                  >
                                    <Trash2 size={11} />
                                  </button>
                                </div>
                              )}
                            </div>
                          ) : (
                            /* Empty Cell: Quick Add Button for Admin */
                            <div className="h-full min-h-[65px] flex items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/40 hover:bg-blue-50/40 hover:border-blue-300 transition-all">
                              {isAdmin ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenCreate(d.key, preset.start, preset.end)}
                                  className="w-full h-full flex flex-col items-center justify-center p-2 text-slate-400 hover:text-blue-600"
                                  title={`Tambah Jadwal Hari ${d.label} ${preset.label}`}
                                >
                                  <Plus size={14} />
                                  <span className="text-[10px] mt-0.5 font-medium">Isi Slot</span>
                                </button>
                              ) : (
                                <span className="text-[10px] text-slate-300">-</span>
                              )}
                            </div>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      </div>

      {/* ============================================================== */}
      {/* DEDICATED OFFICIAL PRINT DOCUMENT (100% Zero Truncation)       */}
      {/* ============================================================== */}
      <div id="schedule-print-document" className="hidden print:block font-sans text-black">
        {/* Kop Surat Resmi Lembaga / Sekolah */}
        <div className="border-b-2 border-black pb-3 mb-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-black uppercase tracking-wider text-black">
                SMK PRATAMA • appleEdu System
              </h2>
              <p className="text-[10px] font-semibold text-slate-700 uppercase tracking-wide">
                Sistem Informasi Manajemen Jadwal Pelajaran Terpadu
              </p>
            </div>
            <div className="text-right text-[10px] text-slate-700">
              <p>Tahun Pelajaran: <span className="font-bold text-black">2026/2027</span></p>
              <p>Semester: <span className="font-bold text-black">Ganjil</span></p>
            </div>
          </div>

          <div className="mt-2.5 pt-2 border-t border-slate-300 text-center">
            <h3 className="text-base font-extrabold uppercase tracking-wide text-black">
              JADWAL PELAJARAN MINGGUAN KELAS {selectedClassGroupName}
            </h3>
            <p className="text-[11px] text-slate-600">
              Format Standar Kurikulum Pendidikan Nasional • Berlaku Efektif Kegiatan Belajar Mengajar (KBM)
            </p>
          </div>
        </div>

        {/* FORMAT 1: TABEL MATRIKS MINGGUAN 6 HARI (SENIN S/D SABTU) */}
        {printFormat === 'matrix' && (
          <div className="w-full">
            <table className="w-full border-collapse border border-black table-fixed text-center">
              <thead>
                <tr className="bg-slate-100 border-b border-black text-black font-bold">
                  <th className="border border-black py-2 px-1 text-[11px] uppercase w-[13%]">
                    Jam / Slot
                  </th>
                  {DAYS.map((d) => (
                    <th
                      key={d.key}
                      className="border border-black py-2 px-1 text-[11px] uppercase w-[14.5%]"
                    >
                      {d.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TIME_PRESETS.map((preset, pIdx) => (
                  <tr key={preset.label} className="border-b border-black">
                    {/* Kolom Jam */}
                    <td className="border border-black py-2 px-1 bg-slate-50 font-mono align-middle">
                      <div className="font-bold text-xs text-black">{preset.label}</div>
                      <div className="text-[10px] text-slate-700 mt-0.5">
                        {preset.start} - {preset.end}
                      </div>
                    </td>

                    {/* Kolom Hari Senin s/d Sabtu */}
                    {DAYS.map((d) => {
                      const dayList = schedulesByDay.get(d.key) || []
                      const matchedItem = dayList.find(
                        (item) => item.start_time <= preset.start && item.end_time >= preset.end
                      ) || dayList[pIdx]

                      return (
                        <td
                          key={d.key}
                          className={`border border-black align-top text-left ${
                            printOrientation === 'landscape' ? 'p-2' : 'p-1'
                          }`}
                        >
                          {matchedItem ? (
                            <div className="flex flex-col h-full justify-between">
                              <div>
                                <div
                                  className={`font-bold text-black leading-tight ${
                                    printOrientation === 'landscape' ? 'text-[11px]' : 'text-[9.5px]'
                                  }`}
                                >
                                  {matchedItem.subject?.name}
                                </div>
                                <div
                                  className={`text-slate-800 mt-0.5 font-medium leading-tight ${
                                    printOrientation === 'landscape' ? 'text-[9.5px]' : 'text-[8.5px]'
                                  }`}
                                >
                                  {matchedItem.teacher?.name}
                                </div>
                              </div>
                              {matchedItem.room && (
                                <div className="text-[8.5px] font-mono text-slate-600 mt-1">
                                  [{matchedItem.room}]
                                </div>
                              )}
                            </div>
                          ) : (
                            <div className="text-center text-slate-400 py-2 text-xs">-</div>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* FORMAT 2: DAFTAR TERSTRUKTUR PER HARI (Khusus Vertikal / Portrait) */}
        {printFormat === 'daily' && (
          <div className="grid grid-cols-2 gap-3.5">
            {DAYS.map((d) => {
              const dayList = schedulesByDay.get(d.key) || []
              return (
                <div key={d.key} className="border border-black rounded p-2.5 break-inside-avoid">
                  <div className="bg-slate-100 border-b border-black px-2 py-1 font-bold text-xs uppercase flex items-center justify-between">
                    <span>Hari {d.label}</span>
                    <span className="text-[10px] font-normal text-slate-600">{dayList.length} Mapel</span>
                  </div>
                  {dayList.length === 0 ? (
                    <p className="text-[10px] text-slate-500 italic py-2 text-center">Tidak ada mata pelajaran</p>
                  ) : (
                    <table className="w-full text-left text-[10px] mt-1.5 border-collapse">
                      <tbody>
                        {dayList.map((item) => (
                          <tr key={item.id} className="border-b border-slate-200 last:border-b-0">
                            <td className="py-1 font-mono text-slate-700 w-24 align-top">
                              {item.start_time} - {item.end_time}
                            </td>
                            <td className="py-1 align-top">
                              <div className="font-bold text-black">{item.subject?.name}</div>
                              <div className="text-slate-700 text-[9px]">
                                {item.teacher?.name} {item.room ? `• [${item.room}]` : ''}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* Kolom Tanda Tangan Resmi Pengesahan */}
        {printIncludeSignatures && (
          <div className="mt-8 pt-4 flex items-start justify-between text-xs text-black break-inside-avoid">
            <div className="text-center w-56">
              <p>Mengetahui,</p>
              <p className="font-bold">Kepala Sekolah</p>
              <div className="h-16"></div>
              <p className="font-bold underline">{signatureConfig.principalName}</p>
              <p className="text-[10px] text-slate-600">
                {signatureConfig.principalNip.startsWith('NIP')
                  ? signatureConfig.principalNip
                  : `NIP. ${signatureConfig.principalNip}`}
              </p>
            </div>

            <div className="text-center w-56">
              <p>{signatureConfig.city}, {currentDateFormatted}</p>
              <p className="font-bold">Wali Kelas / Waka Kurikulum</p>
              <div className="h-16"></div>
              <p className="font-bold underline">{signatureConfig.homeroomName}</p>
              <p className="text-[10px] text-slate-600">
                {signatureConfig.homeroomNip.startsWith('NIP')
                  ? signatureConfig.homeroomNip
                  : `NIP. ${signatureConfig.homeroomNip}`}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* MODAL INPUT JADWAL SUPER CEPAT (FAST ADMIN ENTRY)              */}
      {/* ============================================================== */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in-50 zoom-in-95">
            {/* Modal Header */}
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-gradient-to-r from-blue-50 to-white">
              <div className="flex items-center gap-2.5">
                <div className="grid h-8 w-8 place-items-center rounded-xl bg-blue-600 text-white shadow-sm">
                  <Clock size={16} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {editingItem ? 'Edit Jadwal Pelajaran' : 'Tambah Jadwal Pelajaran'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Pilih slot waktu cepat atau preset ruangan untuk mempercepat entri data.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmitModal} className="p-6 space-y-4">
              {saveSuccessToast && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800 flex items-center gap-2">
                  <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                  <span>{saveSuccessToast}</span>
                </div>
              )}

              {modalError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle size={15} className="shrink-0 mt-0.5" />
                  <span>{modalError}</span>
                </div>
              )}

              {/* Rombel & Hari */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Rombel (Kelas) <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={modalForm.class_group_id}
                    onChange={(e) => setModalForm({ ...modalForm, class_group_id: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-hidden"
                  >
                    <option value={0} disabled>
                      Pilih Rombel
                    </option>
                    {options.class_groups.map((cg) => (
                      <option key={cg.id} value={cg.id}>
                        {cg.name} (Tingkat {cg.grade_level})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Hari Pelajaran <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={modalForm.day_of_week}
                    onChange={(e) => setModalForm({ ...modalForm, day_of_week: Number(e.target.value) as DayOfWeek })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-hidden"
                  >
                    {DAYS.map((d) => (
                      <option key={d.key} value={d.key}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Mata Pelajaran & Guru Pengampu (Auto-Matching) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Mata Pelajaran <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={modalForm.subject_id}
                    onChange={(e) => handleSubjectChange(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-hidden"
                  >
                    <option value={0} disabled>
                      Pilih Mata Pelajaran
                    </option>
                    {options.subjects.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name} ({sub.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Guru Pengampu <span className="text-red-500">*</span>
                  </label>
                  <select
                    required
                    value={modalForm.teacher_id}
                    onChange={(e) => setModalForm({ ...modalForm, teacher_id: Number(e.target.value) })}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-blue-500 focus:outline-hidden"
                  >
                    <option value={0} disabled>
                      Pilih Guru
                    </option>
                    {options.teachers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Slot Jam Cepat (Quick Time Slot Presets) */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pilih Jam Cepat (Klik untuk Isi Otomatis)
                </label>
                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                  {TIME_PRESETS.map((preset) => {
                    const isSelected = modalForm.start_time === preset.start && modalForm.end_time === preset.end
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => setModalForm({ ...modalForm, start_time: preset.start, end_time: preset.end })}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                          isSelected
                            ? 'bg-blue-600 text-white shadow-2xs'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {preset.label}: {preset.start}-{preset.end}
                      </button>
                    )
                  })}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="block text-[11px] text-slate-500 mb-1">Jam Mulai</span>
                    <input
                      type="time"
                      required
                      value={modalForm.start_time}
                      onChange={(e) => setModalForm({ ...modalForm, start_time: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-hidden font-mono"
                    />
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500 mb-1">Jam Selesai</span>
                    <input
                      type="time"
                      required
                      value={modalForm.end_time}
                      onChange={(e) => setModalForm({ ...modalForm, end_time: e.target.value })}
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-800 focus:border-blue-500 focus:outline-hidden font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Ruangan & Preset Cepat */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700">Ruangan / Lab</label>
                  <div className="flex items-center gap-1 overflow-x-auto">
                    {ROOM_PRESETS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setModalForm({ ...modalForm, room: r })}
                        className="text-[10px] text-slate-600 hover:text-blue-700 hover:bg-slate-100 px-1.5 py-0.5 rounded"
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
                <input
                  type="text"
                  placeholder="Contoh: Lab Komputer 1 atau R. Teori 2"
                  value={modalForm.room || ''}
                  onChange={(e) => setModalForm({ ...modalForm, room: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              {/* Catatan */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan Tambahan (Opsional)</label>
                <input
                  type="text"
                  placeholder="Contoh: Bawa buku praktikum atau laptop"
                  value={modalForm.notes || ''}
                  onChange={(e) => setModalForm({ ...modalForm, notes: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-hidden"
                />
              </div>

              {/* Modal Action Buttons: Simpan & Tutup ATAU Simpan & Tambah Lagi */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-100">
                <Button type="button" variant="secondary" onClick={() => setIsModalOpen(false)}>
                  Batal
                </Button>

                <div className="flex items-center gap-2 w-full sm:w-auto">
                  {!editingItem && (
                    <Button
                      type="button"
                      variant="secondary"
                      disabled={modalSubmitting}
                      onClick={handleSaveAndAddNext}
                      className="gap-1.5 text-xs text-blue-700 border-blue-200 hover:bg-blue-50"
                      title="Simpan jadwal ini dan otomatis geser ke jam pelajaran berikutnya"
                    >
                      <Zap size={14} className="text-amber-500" />
                      Simpan & Tambah Lagi
                    </Button>
                  )}

                  <Button
                    type="submit"
                    disabled={modalSubmitting}
                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs shadow-xs"
                  >
                    {modalSubmitting
                      ? 'Menyimpan...'
                      : editingItem
                      ? 'Perbarui Jadwal'
                      : 'Simpan & Selesai'}
                  </Button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Impor Jadwal Pelajaran (Excel) */}
      <ScheduleImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        options={options}
        onImported={async () => {
          await fetchSchedules()
        }}
      />

      {/* Modal Pengaturan Cetak Jadwal (Landscape / Portrait) */}
      <SchedulePrintModal
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        schedules={schedules}
        classGroupName={selectedClassGroupName}
        options={options}
        orientation={printOrientation}
        setOrientation={setPrintOrientation}
        printFormat={printFormat}
        setPrintFormat={setPrintFormat}
        includeSignatures={printIncludeSignatures}
        setIncludeSignatures={setPrintIncludeSignatures}
        signatureConfig={signatureConfig}
        setSignatureConfig={setSignatureConfig}
        defaultHomeroomTeacherName={defaultHomeroomTeacherName}
        defaultHomeroomTeacherNip={defaultHomeroomTeacherNip}
      />
    </AppShell>
  )
}
