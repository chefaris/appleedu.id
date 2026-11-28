import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  BookCopy,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  Eye,
  FileQuestion,
  FileSpreadsheet,
  Filter,
  GraduationCap,
  HelpCircle,
  Lock,
  Plus,
  Search,
  Send,
  Settings2,
  Shuffle,
  Sparkles,
  Trash2,
  UsersRound,
} from 'lucide-react'
import { Link, useParams } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { Badge, Button, Card } from '@/components/ui'
import { quizApi, type BankItem, type Quiz } from '@/features/quiz/api'
import QuizImportModal from '@/features/quiz/QuizImportModal'
import { exportQuizQuestionsToExcel } from '@/features/quiz/quizExport'
import { AiQuestionGeneratorModal } from '@/features/quiz/AiQuestionGeneratorModal'

const HOURS_24 = Array.from({ length: 24 }, (_, i) => {
  const h = String(i).padStart(2, '0')
  return { val: h, label: `${h}:00` }
})

const MINUTES_60 = Array.from({ length: 60 }, (_, i) => {
  const m = String(i).padStart(2, '0')
  return { val: m, label: `:${m}` }
})

function toBackendDateTime(val?: string | null): string | null {
  if (!val) return null
  const d = new Date(val)
  if (isNaN(d.getTime())) return null
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:00`
}

const DURATION_PRESETS = [
  { val: 15, label: '15 Menit (Kuis Kilat)' },
  { val: 20, label: '20 Menit' },
  { val: 30, label: '30 Menit (Kuis Singkat)' },
  { val: 45, label: '45 Menit (1 Jam Pelajaran)' },
  { val: 60, label: '60 Menit (Standar 1 Jam)' },
  { val: 75, label: '75 Menit' },
  { val: 90, label: '90 Menit (Ujian Tengah Semester)' },
  { val: 120, label: '120 Menit (Ujian Akhir Semester / UAS)' },
  { val: 180, label: '180 Menit (3 Jam Ujian Khusus)' },
]

const ATTEMPT_PRESETS = [
  { val: 1, label: '1 Kali (Ujian Resmi / Ulangan — Standar)' },
  { val: 2, label: '2 Kali (1x Ujian + 1x Remedial Langsung)' },
  { val: 3, label: '3 Kali (Latihan Terbimbing)' },
  { val: 5, label: '5 Kali (Latihan Mandiri)' },
  { val: 10, label: '10 Kali (Latihan Bebas Tanpa Batas)' },
]

interface ScheduleTimePickerProps {
  label: string
  helper: string
  value?: string | null
  onChange: (iso: string | null) => void
}

function ScheduleTimePicker({ label, helper, value, onChange }: ScheduleTimePickerProps) {
  const parsed = useMemo(() => {
    if (!value) return { date: '', hour: '07', minute: '00', isSet: false }
    try {
      const d = new Date(value)
      if (isNaN(d.getTime())) return { date: '', hour: '07', minute: '00', isSet: false }
      const pad = (n: number) => String(n).padStart(2, '0')
      return {
        date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        hour: pad(d.getHours()),
        minute: pad(d.getMinutes()),
        isSet: true,
      }
    } catch {
      return { date: '', hour: '07', minute: '00', isSet: false }
    }
  }, [value])

  const handleDateChange = (newDate: string) => {
    if (!newDate) {
      onChange(null)
      return
    }
    const d = new Date(`${newDate}T${parsed.hour}:${parsed.minute}:00`)
    onChange(d.toISOString())
  }

  const handleHourChange = (newHour: string) => {
    const today = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    const targetDate = parsed.date || `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`
    const d = new Date(`${targetDate}T${newHour}:${parsed.minute}:00`)
    onChange(d.toISOString())
  }

  const handleMinuteChange = (newMinute: string) => {
    const today = new Date()
    const pad = (n: number) => String(n).padStart(2, '0')
    const targetDate = parsed.date || `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`
    const d = new Date(`${targetDate}T${parsed.hour}:${newMinute}:00`)
    onChange(d.toISOString())
  }

  const formattedDisplay = useMemo(() => {
    if (!parsed.isSet || !parsed.date) return null
    try {
      const d = new Date(`${parsed.date}T${parsed.hour}:${parsed.minute}:00`)
      return (
        d.toLocaleDateString('id-ID', {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }) + ` pukul ${parsed.hour}:${parsed.minute} WIB`
      )
    } catch {
      return `${parsed.date} pukul ${parsed.hour}:${parsed.minute} WIB`
    }
  }, [parsed])

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 space-y-2">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-blue-600" />
            {label}
          </span>
          <p className="text-[10px] text-slate-500 leading-tight mt-0.5">{helper}</p>
        </div>
        {parsed.isSet && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-rose-600 hover:text-rose-700 hover:underline cursor-pointer shrink-0"
            title="Hapus batasan waktu ini"
          >
            <Trash2 size={11} />
            Hapus
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {/* Kolom 1: Tanggal */}
        <div>
          <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
            1. Tanggal
          </label>
          <input
            type="date"
            value={parsed.date}
            onChange={(e) => handleDateChange(e.target.value)}
            className="input !py-1 !px-2 text-xs w-full bg-white font-medium cursor-pointer"
          />
        </div>

        {/* Kolom 2: Jam 24 Jam Dropdown */}
        <div>
          <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
            2. Jam
          </label>
          <select
            value={parsed.hour}
            onChange={(e) => handleHourChange(e.target.value)}
            className="input !py-1 !px-2 text-xs w-full bg-white font-medium cursor-pointer"
          >
            {HOURS_24.map((h) => (
              <option key={h.val} value={h.val}>
                {h.label}
              </option>
            ))}
          </select>
        </div>

        {/* Kolom 3: Menit Dropdown */}
        <div>
          <label className="text-[9px] font-bold text-slate-500 uppercase tracking-wider block mb-0.5">
            3. Menit
          </label>
          <select
            value={parsed.minute}
            onChange={(e) => handleMinuteChange(e.target.value)}
            className="input !py-1 !px-2 text-xs w-full bg-white font-medium cursor-pointer"
          >
            {MINUTES_60.map((m) => (
              <option key={m.val} value={m.val}>
                {m.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Pratinjau Terpilih */}
      <div className="pt-1 border-t border-slate-200/60 text-[10.5px] font-medium flex items-center justify-between">
        {parsed.isSet && parsed.date ? (
          <div className="text-blue-700 flex items-center gap-1.5">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-600 inline-block"></span>
            <span>Jadwal Aktif: <strong>{formattedDisplay}</strong></span>
          </div>
        ) : (
          <span className="text-slate-400 italic">
            Belum ditentukan jadwal (kuis bebas diakses).
          </span>
        )}
      </div>
    </div>
  )
}

export default function TeacherQuizEditor() {
  const { id } = useParams()
  const quizId = Number(id)

  const [q, setQ] = useState<Quiz | null>(null)
  const [tab, setTab] = useState<'questions' | 'bank' | 'settings' | 'results'>('questions')
  const [bank, setBank] = useState<BankItem[]>([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveSuccess, setSaveSuccess] = useState(false)
  const [showImport, setShowImport] = useState(false)
  const [showAiModal, setShowAiModal] = useState(false)
  const [exporting, setExporting] = useState(false)

  // Bank Soal Filter & Search State
  const [bankSearch, setBankSearch] = useState('')
  const [bankSubjectFilter, setBankSubjectFilter] = useState('all')
  const [bankTypeFilter, setBankTypeFilter] = useState('all')
  const [expandedBankIds, setExpandedBankIds] = useState<number[]>([])

  // Daftar Soal View Mode & Expand State
  const [questionViewMode, setQuestionViewMode] = useState<'compact' | 'detailed'>('compact')
  const [expandedQuizQuestionIds, setExpandedQuizQuestionIds] = useState<number[]>([])
  const toggleExpandQuizQuestion = (id: number) => {
    setExpandedQuizQuestionIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  // Form Tambah Soal Manual
  const [form, setForm] = useState({
    type: 'multiple_choice',
    question: '',
    explanation: '',
    points: 10,
    options: [
      { option_text: '', is_correct: true },
      { option_text: '', is_correct: false },
      { option_text: '', is_correct: false },
      { option_text: '', is_correct: false },
    ],
  })

  async function load() {
    try {
      setQ((await quizApi.teacher.get(quizId)).data)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat kuis.')
    }
  }

  useEffect(() => {
    void load()
  }, [quizId])

  useEffect(() => {
    if (tab === 'bank') {
      quizApi.teacher
        .bank()
        .then((r) => setBank(r.data))
        .catch((e) => setError(e instanceof Error ? e.message : 'Gagal memuat bank soal.'))
    }
  }, [tab])

  async function saveSettings() {
    if (!q) return
    setSaving(true)
    setError('')
    setSaveSuccess(false)
    try {
      const payload: Partial<Quiz> = {
        ...q,
        opens_at: toBackendDateTime(q.opens_at),
        closes_at: toBackendDateTime(q.closes_at),
      }
      await quizApi.teacher.update(q.id, payload)
      await load()
      setSaveSuccess(true)
      setTimeout(() => setSaveSuccess(false), 4000)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan pengaturan kuis.')
    } finally {
      setSaving(false)
    }
  }

  async function addQuestion() {
    if (!form.question.trim()) return
    setSaving(true)
    try {
      await quizApi.teacher.createQuestion(quizId, {
        type: form.type,
        question: form.question,
        explanation: form.explanation,
        default_points: form.points,
        options: form.type === 'essay' ? [] : form.options,
      })
      setForm({
        type: 'multiple_choice',
        question: '',
        explanation: '',
        points: 10,
        options: [
          { option_text: '', is_correct: true },
          { option_text: '', is_correct: false },
          { option_text: '', is_correct: false },
          { option_text: '', is_correct: false },
        ],
      })
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menambahkan soal.')
    } finally {
      setSaving(false)
    }
  }

  async function publish() {
    if (!q) return
    try {
      await quizApi.teacher.publish(q.id, q.status !== 'published')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal mengubah status kuis.')
    }
  }

  async function handleExport() {
    if (!q) return
    setExporting(true)
    try {
      await exportQuizQuestionsToExcel(q)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal mengekspor soal ke Excel.')
    } finally {
      setExporting(false)
    }
  }

  // Toggle pratinjau opsi jawaban bank soal
  const toggleExpandBankItem = (id: number) => {
    setExpandedBankIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  // Daftar mata pelajaran unik yang ada di Bank Soal
  const availableBankSubjects = useMemo(() => {
    const list: string[] = []
    bank.forEach((b) => {
      if (b.subject?.name && !list.includes(b.subject.name)) {
        list.push(b.subject.name)
      }
    })
    return list
  }, [bank])

  // Penyaringan Soal di Bank Soal (Filter & Search)
  const filteredBank = useMemo(() => {
    return bank.filter((item) => {
      const qText = (item.question || '').toLowerCase()
      const searchMatch = !bankSearch.trim() || qText.includes(bankSearch.toLowerCase().trim())
      const subjectMatch =
        bankSubjectFilter === 'all' || item.subject?.name === bankSubjectFilter
      const typeMatch = bankTypeFilter === 'all' || item.type === bankTypeFilter
      return searchMatch && subjectMatch && typeMatch
    })
  }, [bank, bankSearch, bankSubjectFilter, bankTypeFilter])

  if (!q) {
    return (
      <AppShell title="Quiz Builder">
        <Card className="h-52 animate-pulse bg-slate-100" />
      </AppShell>
    )
  }

  const qs = q.questions ?? []
  // Kumpulan ID bank item yang sudah ada di dalam kuis saat ini
  const existingBankItemIds = new Set(
    qs.map((qq) => (qq as any).bank_item_id ?? (qq as any).bank_item?.id ?? (qq as any).bankItem?.id)
  )

  return (
    <AppShell title="Quiz Builder">
      {/* Header Halaman Kompak */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            className="mb-1 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition"
            to="/quiz"
          >
            <ArrowLeft size={13} />
            Kembali ke Kuis & Ujian
          </Link>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-bold tracking-tight text-slate-900">{q.title}</h2>
            <Badge tone={q.status === 'published' ? 'green' : 'amber'} className="font-semibold uppercase text-[10px]">
              {q.status === 'published' ? 'Sudah Terbit' : 'Draft'}
            </Badge>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{q.classroom?.title}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="secondary"
            className="border-blue-200 text-blue-700 bg-blue-50/60 hover:bg-blue-100/80 gap-1.5 font-semibold text-[11px] !min-h-0 !py-1 !px-2.5 cursor-pointer"
            onClick={() => setShowAiModal(true)}
          >
            <Sparkles size={13} className="text-blue-600" />
            AI Generator Soal
          </Button>
          <Button
            variant="secondary"
            className="text-[11px] font-semibold !min-h-0 !py-1 !px-2.5 cursor-pointer"
            onClick={() => setShowImport(true)}
          >
            <FileSpreadsheet size={13} />
            Impor Excel
          </Button>
          <Button
            variant="secondary"
            className="text-[11px] font-semibold !min-h-0 !py-1 !px-2.5 cursor-pointer"
            onClick={handleExport}
            disabled={exporting || qs.length === 0}
          >
            <Download size={13} />
            {exporting ? 'Mengekspor...' : 'Ekspor Excel'}
          </Button>
          <Button
            onClick={publish}
            variant={q.status === 'published' ? 'secondary' : 'dark'}
            className="gap-1.5 text-[11px] font-semibold !min-h-0 !py-1 !px-2.5 cursor-pointer"
          >
            <Send size={12} />
            {q.status === 'published' ? 'Tarik Publikasi' : 'Publikasikan Kuis'}
          </Button>
        </div>
      </div>

      {error && <Alert text={error} />}

      {/* Sub Menu Tab Navigasi Super Kompak (Segmented Control) */}
      <div className="mb-3.5 flex items-center justify-between border-b border-slate-200/80 pb-2">
        <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl gap-1 border border-slate-200/60 shadow-2xs">
          {(
            [
              ['questions', 'Soal', FileQuestion],
              ['bank', 'Bank Soal', BookCopy],
              ['settings', 'Pengaturan', Settings2],
              ['results', 'Hasil', UsersRound],
            ] as const
          ).map(([k, l, Icon]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                tab === k
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-white/60'
              }`}
            >
              <Icon size={13} className={tab === k ? 'text-white' : 'text-slate-500'} />
              <span>{l}</span>
              {k === 'questions' && qs.length > 0 && (
                <span
                  className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[9px] font-bold ${
                    tab === k ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {qs.length}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: PENGATURAN KUIS (TAMPILAN KOMPAK 2-KOLOM TANPA SCROLL PANJANG) */}
      {tab === 'settings' && (
        <div className="space-y-4 max-w-5xl">
          {/* Quick Save Header Bar */}
          <Card className="p-4 border-slate-200 shadow-2xs flex flex-wrap items-center justify-between gap-3 bg-white">
            <div>
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-blue-600" />
                Pengaturan Kuis
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Kelola durasi pengerjaan, KKM kelulusan, anti-menyontek, dan jadwal ujian.
              </p>
            </div>
            <div className="flex items-center gap-3">
              {saveSuccess && (
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                  <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
                  <span>Pengaturan kuis berhasil disimpan!</span>
                </div>
              )}
              <Button
                disabled={saving}
                onClick={saveSettings}
                className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs gap-1.5 shadow-xs cursor-pointer py-2 px-4"
              >
                {saving ? 'Menyimpan...' : 'Simpan Pengaturan Kuis'}
              </Button>
            </div>
          </Card>

          {/* Grid 2-Kolom: Padat, Rapi, & Langsung Terlihat Tanpa Scroll Panjang */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* KOLOM KIRI: Waktu, Kelulusan & Anti-Menyontek */}
            <div className="space-y-4">
              {/* Kartu 1: Aturan Pengerjaan & Kelulusan */}
              <Card className="p-4 border-slate-200 shadow-2xs space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2">
                  1. Durasi, Percobaan & Kelulusan
                </h4>

                <Field label="Judul Kuis / Ujian" helper="Nama kuis yang akan dilihat siswa.">
                  <input
                    className="input text-xs"
                    value={q.title}
                    onChange={(e) => setQ({ ...q, title: e.target.value })}
                  />
                </Field>

                <div className="grid gap-3 sm:grid-cols-2">
                  <Field
                    label="Durasi Pengerjaan"
                    helper="Hitung mundur waktu ujian saat siswa mulai."
                  >
                    <div className="space-y-1">
                      <select
                        className="input text-xs font-medium cursor-pointer"
                        value={
                          DURATION_PRESETS.some((p) => p.val === q.time_limit_minutes)
                            ? q.time_limit_minutes
                            : 'custom'
                        }
                        onChange={(e) => {
                          if (e.target.value !== 'custom') {
                            setQ({ ...q, time_limit_minutes: Number(e.target.value) })
                          }
                        }}
                      >
                        {DURATION_PRESETS.map((p) => (
                          <option key={p.val} value={p.val}>
                            {p.label}
                          </option>
                        ))}
                        <option value="custom">-- Kustom (Ketik Menit) --</option>
                      </select>
                      {!DURATION_PRESETS.some((p) => p.val === q.time_limit_minutes) && (
                        <div className="flex items-center gap-1.5">
                          <input
                            className="input text-xs"
                            type="number"
                            min={1}
                            max={300}
                            placeholder="Menit..."
                            value={q.time_limit_minutes}
                            onChange={(e) => setQ({ ...q, time_limit_minutes: Number(e.target.value) })}
                          />
                          <span className="text-[11px] text-slate-500 font-medium">Menit</span>
                        </div>
                      )}
                    </div>
                  </Field>

                  <Field
                    label="Batas Percobaan"
                    helper="Frekuensi pengerjaan yang diizinkan."
                  >
                    <div className="space-y-1">
                      <select
                        className="input text-xs font-medium cursor-pointer"
                        value={
                          ATTEMPT_PRESETS.some((p) => p.val === q.max_attempts)
                            ? q.max_attempts
                            : 'custom'
                        }
                        onChange={(e) => {
                          if (e.target.value !== 'custom') {
                            setQ({ ...q, max_attempts: Number(e.target.value) })
                          }
                        }}
                      >
                        {ATTEMPT_PRESETS.map((p) => (
                          <option key={p.val} value={p.val}>
                            {p.label}
                          </option>
                        ))}
                        <option value="custom">-- Kustom (Ketik) --</option>
                      </select>
                      {!ATTEMPT_PRESETS.some((p) => p.val === q.max_attempts) && (
                        <div className="flex items-center gap-1.5">
                          <input
                            className="input text-xs"
                            type="number"
                            min={1}
                            max={10}
                            placeholder="Percobaan..."
                            value={q.max_attempts}
                            onChange={(e) => setQ({ ...q, max_attempts: Number(e.target.value) })}
                          />
                          <span className="text-[11px] text-slate-500 font-medium">Kali</span>
                        </div>
                      )}
                    </div>
                  </Field>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 pt-1 border-t border-slate-100">
                  <Field
                    label="Ambang Kelulusan / KKM (%)"
                    helper="Khusus kuis ini, tidak mengunci rapor."
                  >
                    <div className="relative">
                      <input
                        className="input pr-7 text-xs"
                        type="number"
                        min={0}
                        max={100}
                        step={1}
                        value={q.passing_score}
                        onChange={(e) => setQ({ ...q, passing_score: Number(e.target.value) })}
                      />
                      <span className="absolute right-2.5 top-2 text-xs font-bold text-slate-400">%</span>
                    </div>
                  </Field>

                  <Field
                    label="Pengumuman Nilai"
                    helper="Waktu rilis skor & pembahasan."
                  >
                    <select
                      className="input text-xs font-medium cursor-pointer"
                      value={q.result_policy}
                      onChange={(e) => setQ({ ...q, result_policy: e.target.value as Quiz['result_policy'] })}
                    >
                      <option value="immediately">Langsung Tampil setelah submit</option>
                      <option value="after_close">Setelah Kuis Ditutup</option>
                      <option value="manual">Rilis Manual oleh Guru</option>
                    </select>
                  </Field>
                </div>
              </Card>

              {/* Kartu 2: Keamanan Ujian (Anti-Menyontek) */}
              <Card className="p-4 border-slate-200 shadow-2xs space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2">
                  2. Keamanan Ujian (Anti-Menyontek)
                </h4>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 hover:bg-slate-50 transition cursor-pointer">
                    <input
                      type="checkbox"
                      checked={q.shuffle_questions}
                      onChange={(e) => setQ({ ...q, shuffle_questions: e.target.checked })}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-900 block">Acak Nomor Soal</span>
                      <span className="text-[11px] text-slate-500 block leading-tight mt-0.5">
                        Urutan nomor soal berbeda di setiap siswa.
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3 hover:bg-slate-50 transition cursor-pointer">
                    <input
                      type="checkbox"
                      checked={q.shuffle_options}
                      onChange={(e) => setQ({ ...q, shuffle_options: e.target.checked })}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                    />
                    <div>
                      <span className="text-xs font-bold text-slate-900 block">Acak Pilihan A-B-C-D</span>
                      <span className="text-[11px] text-slate-500 block leading-tight mt-0.5">
                        Posisi opsi jawaban diacak pada layar siswa.
                      </span>
                    </div>
                  </label>
                </div>
              </Card>
            </div>

            {/* KOLOM KANAN: Jadwal & Petunjuk Pengerjaan */}
            <div className="space-y-4">
              {/* Kartu 3: Jadwal Pelaksanaan Ujian (Opsional) */}
              <Card className="p-4 border-slate-200 shadow-2xs space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2">
                  3. Jadwal Pelaksanaan Ujian (Opsional)
                </h4>
                <div className="space-y-2.5">
                  <ScheduleTimePicker
                    label="Waktu Kuis Mulai Dibuka"
                    helper="Siswa baru bisa membuka soal kuis setelah waktu ini."
                    value={q.opens_at}
                    onChange={(val) => setQ({ ...q, opens_at: val })}
                  />

                  <ScheduleTimePicker
                    label="Batas Akhir Waktu Kuis Ditutup"
                    helper="Kuis otomatis terkunci dan tidak menerima jawaban setelah waktu ini."
                    value={q.closes_at}
                    onChange={(val) => setQ({ ...q, closes_at: val })}
                  />
                </div>
              </Card>

              {/* Kartu 4: Petunjuk Pengerjaan */}
              <Card className="p-4 border-slate-200 shadow-2xs space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100 pb-2">
                  4. Petunjuk Pengerjaan untuk Siswa (Opsional)
                </h4>
                <textarea
                  className="w-full h-20 rounded-xl border border-slate-200 p-2.5 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-hidden resize-none"
                  placeholder="Contoh: Berdoalah sebelum mengerjakan. Kerjakan soal yang mudah terlebih dahulu. Dilarang membuka tab lain..."
                  value={q.instructions ?? ''}
                  onChange={(e) => setQ({ ...q, instructions: e.target.value })}
                />
              </Card>

              {/* Bottom Save Button as Secondary Trigger */}
              <div className="flex justify-end pt-1">
                <Button
                  disabled={saving}
                  onClick={saveSettings}
                  className="bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs gap-1.5 shadow-xs cursor-pointer py-2 px-5 w-full sm:w-auto"
                >
                  {saving ? 'Menyimpan Pengaturan...' : 'Simpan Pengaturan Kuis'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: DAFTAR SOAL KUIS (KOMPAK DENGAN TOGGLE MODE) */}
      {tab === 'questions' && (
        <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
          <div className="space-y-3">
            {/* Quick Summary & View Mode Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-white rounded-xl border border-slate-200 shadow-2xs">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <span className="rounded-md bg-blue-50 text-blue-700 px-2 py-0.5 border border-blue-200">
                  {qs.length} Butir Soal
                </span>
                <span className="text-slate-400">•</span>
                <span>
                  Total Bobot: <strong className="text-slate-900">{qs.reduce((acc, curr) => acc + Number(curr.points), 0)} Poin</strong>
                </span>
              </div>

              {/* Toggle Mode Tampilan Ringkas / Lengkap */}
              <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setQuestionViewMode('compact')}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                    questionViewMode === 'compact'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Mode Ringkas
                </button>
                <button
                  type="button"
                  onClick={() => setQuestionViewMode('detailed')}
                  className={`px-2.5 py-1 rounded-md transition cursor-pointer ${
                    questionViewMode === 'detailed'
                      ? 'bg-white text-slate-900 shadow-2xs'
                      : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  Mode Lengkap
                </button>
              </div>
            </div>

            {qs.length === 0 && (
              <Card className="p-8 text-center text-sm text-slate-500">
                Belum ada soal pada kuis ini. Tambahkan soal pertama dari formulir di samping kanan, impor dari Excel, atau gunakan AI Generator.
              </Card>
            )}

            {qs.map((qq, i) => {
              const item = qq.bank_item ?? qq.bankItem
              const isExpanded = questionViewMode === 'detailed' || expandedQuizQuestionIds.includes(qq.id)

              return (
                <Card key={qq.id} className="p-3.5 border-slate-200 shadow-2xs hover:border-slate-300 transition">
                  <div className="flex items-start gap-3">
                    <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-slate-900 text-[11px] font-bold text-white">
                      {i + 1}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge className="text-[10px] font-bold">
                            {item?.type ? (item.type === 'essay' ? 'ESAI' : item.type.replace('_', ' ')) : 'SOAL'}
                          </Badge>
                          <span className="text-xs font-semibold text-blue-700">{Number(qq.points)} poin</span>
                        </div>
                        <div className="flex items-center gap-1">
                          {item?.options && item.options.length > 0 && questionViewMode === 'compact' && (
                            <button
                              type="button"
                              onClick={() => toggleExpandQuizQuestion(qq.id)}
                              className="text-[11px] font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-0.5 px-2 py-0.5 rounded hover:bg-blue-50 transition cursor-pointer"
                            >
                              <span>{isExpanded ? 'Tutup Opsi' : `Lihat ${item.options.length} Opsi`}</span>
                              {isExpanded ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                            </button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-slate-400 hover:text-red-600 cursor-pointer"
                            title="Hapus soal dari kuis ini"
                            onClick={async () => {
                              await quizApi.teacher.removeQuestion(quizId, qq.id)
                              await load()
                            }}
                          >
                            <Trash2 size={14} />
                          </Button>
                        </div>
                      </div>

                      <p className="mt-1.5 text-xs font-medium leading-relaxed text-slate-900">
                        {item?.question}
                      </p>

                      {/* Opsi Pilihan Ganda (Tampil jika mode Lengkap atau di-expand) */}
                      {item?.options?.length && isExpanded ? (
                        <div className="mt-2.5 grid gap-1.5 sm:grid-cols-2">
                          {item.options.map((o) => (
                            <div
                              key={o.id}
                              className={`rounded-lg border px-2.5 py-1.5 text-xs flex items-start gap-2 ${
                                o.is_correct
                                  ? 'border-emerald-300 bg-emerald-50/80 text-emerald-800 font-semibold'
                                  : 'border-slate-200 bg-slate-50 text-slate-600'
                              }`}
                            >
                              <span className="flex-1">{o.option_text}</span>
                              {o.is_correct && <Check size={13} className="text-emerald-600 font-bold shrink-0 mt-0.5" />}
                            </div>
                          ))}
                        </div>
                      ) : null}

                      {/* Rubrik / Penjelasan */}
                      {item?.explanation && isExpanded && (
                        <div className="mt-2.5 rounded-lg border border-amber-200/80 bg-amber-50/40 p-2 text-[11px] text-slate-700">
                          <span className="font-bold text-amber-900 block mb-0.5">
                            {item.type === 'essay' ? 'Pedoman Penskoran:' : 'Pembahasan:'}
                          </span>
                          <span className="whitespace-pre-line leading-relaxed">{item.explanation}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              )
            })}
          </div>

          {/* Form Tambah Soal Manual (Sticky & Ringkas) */}
          <Card className="h-fit p-4 xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto border-slate-200 shadow-2xs">
            <h3 className="flex items-center gap-2 font-bold text-sm text-slate-900">
              <Plus size={16} className="text-blue-600" />
              Tambah Soal Baru
            </h3>
            <div className="mt-4 space-y-4">
              <Field label="Tipe Soal">
                <select
                  className="input text-xs"
                  value={form.type}
                  onChange={(e) => {
                    const type = e.target.value
                    setForm((v) => ({
                      ...v,
                      type,
                      options:
                        type === 'true_false'
                          ? [
                              { option_text: 'Benar', is_correct: true },
                              { option_text: 'Salah', is_correct: false },
                            ]
                          : type === 'essay'
                          ? []
                          : [
                              { option_text: '', is_correct: true },
                              { option_text: '', is_correct: false },
                              { option_text: '', is_correct: false },
                              { option_text: '', is_correct: false },
                            ],
                    }))
                  }}
                >
                  <option value="multiple_choice">Pilihan Ganda (Opsi A–D)</option>
                  <option value="true_false">Benar / Salah</option>
                  <option value="essay">Esai / Uraian</option>
                </select>
              </Field>

              <Field label="Pertanyaan Soal">
                <textarea
                  className="min-h-24 w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800 focus:border-blue-500 focus:outline-hidden"
                  placeholder="Tuliskan pertanyaan di sini..."
                  value={form.question}
                  onChange={(e) => setForm((v) => ({ ...v, question: e.target.value }))}
                />
              </Field>

              <Field label="Bobot Poin">
                <input
                  className="input text-xs"
                  type="number"
                  min={1}
                  value={form.points}
                  onChange={(e) => setForm((v) => ({ ...v, points: Number(e.target.value) }))}
                />
              </Field>

              {form.type === 'multiple_choice' && (
                <div className="space-y-2">
                  <span className="block text-[11px] font-semibold text-slate-500">Pilihan Jawaban (Tandai yang benar)</span>
                  {form.options.map((o, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="correct"
                        title="Pilih sebagai jawaban benar"
                        checked={o.is_correct}
                        onChange={() =>
                          setForm((v) => ({
                            ...v,
                            options: v.options.map((x, j) => ({ ...x, is_correct: j === i })),
                          }))
                        }
                        className="h-4 w-4 text-blue-600 cursor-pointer"
                      />
                      <input
                        className="input text-xs"
                        placeholder={`Pilihan Jawaban ${String.fromCharCode(65 + i)}`}
                        value={o.option_text}
                        onChange={(e) =>
                          setForm((v) => ({
                            ...v,
                            options: v.options.map((x, j) =>
                              j === i ? { ...x, option_text: e.target.value } : x
                            ),
                          }))
                        }
                      />
                    </div>
                  ))}
                </div>
              )}

              {form.type === 'true_false' && (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setForm((v) => ({
                        ...v,
                        options: [
                          { option_text: 'Benar', is_correct: true },
                          { option_text: 'Salah', is_correct: false },
                        ],
                      }))
                    }
                    className={`rounded-xl border p-2.5 text-xs font-bold transition-all cursor-pointer ${
                      form.options[0]?.is_correct ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200'
                    }`}
                  >
                    Benar ✓
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((v) => ({
                        ...v,
                        options: [
                          { option_text: 'Benar', is_correct: false },
                          { option_text: 'Salah', is_correct: true },
                        ],
                      }))
                    }
                    className={`rounded-xl border p-2.5 text-xs font-bold transition-all cursor-pointer ${
                      form.options[1]?.is_correct ? 'border-blue-500 bg-blue-50 text-blue-700' : 'border-slate-200'
                    }`}
                  >
                    Salah ✓
                  </button>
                </div>
              )}

              <Button
                className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold gap-1.5"
                disabled={saving}
                onClick={addQuestion}
              >
                <Plus size={15} />
                {saving ? 'Menyimpan...' : 'Simpan ke Kuis'}
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: BANK SOAL SAYA (DILENGKAPI SEARCH, FILTER MAPEL & STATUS CERDAS) */}
      {tab === 'bank' && (
        <Card className="overflow-hidden border-slate-200 shadow-2xs">
          {/* Header Bank Soal */}
          <div className="border-b border-slate-100 p-5 bg-slate-50/60">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-base text-slate-900">Bank Soal Saya</h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Seluruh bank soal yang pernah Anda buat tersimpan di sini dan siap digunakan ulang kapan pun.
                </p>
              </div>
              <Badge tone="blue" className="text-xs px-2.5 py-1 font-semibold">
                {filteredBank.length} Soal Tersedia
              </Badge>
            </div>

            {/* Toolbar Filter & Pencarian Bank Soal */}
            <div className="mt-4 grid gap-3 sm:grid-cols-1 md:grid-cols-3">
              {/* Search Bar */}
              <div className="relative">
                <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Cari kata kunci pertanyaan soal..."
                  value={bankSearch}
                  onChange={(e) => setBankSearch(e.target.value)}
                  className="input !pl-10 text-xs"
                />
              </div>

              {/* Filter Mata Pelajaran */}
              <div className="relative">
                <select
                  value={bankSubjectFilter}
                  onChange={(e) => setBankSubjectFilter(e.target.value)}
                  className="input text-xs font-medium cursor-pointer"
                >
                  <option value="all">Semua Mata Pelajaran ({bank.length})</option>
                  {availableBankSubjects.map((s) => (
                    <option key={s} value={s}>
                      Mapel: {s}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filter Tipe Soal */}
              <div>
                <select
                  value={bankTypeFilter}
                  onChange={(e) => setBankTypeFilter(e.target.value)}
                  className="input text-xs font-medium cursor-pointer"
                >
                  <option value="all">Semua Tipe Soal</option>
                  <option value="multiple_choice">Pilihan Ganda</option>
                  <option value="essay">Esai / Uraian</option>
                  <option value="true_false">Benar / Salah</option>
                </select>
              </div>
            </div>
          </div>

          {/* Daftar Butir Soal di Bank Soal (Scrollable Container Kompak) */}
          <div className="divide-y divide-slate-100 max-h-[560px] overflow-y-auto">
            {filteredBank.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                {bankSearch || bankSubjectFilter !== 'all' || bankTypeFilter !== 'all'
                  ? 'Tidak ada butir soal yang cocok dengan kriteria pencarian / filter Anda.'
                  : 'Bank soal masih kosong.'}
              </div>
            ) : (
              filteredBank.map((item) => {
                const isAlreadyInQuiz = existingBankItemIds.has(item.id)
                const isExpanded = expandedBankIds.includes(item.id)

                return (
                  <div key={item.id} className="p-4 hover:bg-slate-50/50 transition">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2 mb-2">
                          {/* Badge Mapel Asal */}
                          {item.subject?.name && (
                            <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 border border-blue-200">
                              {item.subject.name}
                            </span>
                          )}
                          <Badge className="text-[10px] uppercase font-bold">
                            {item.type === 'essay' ? 'ESAI' : item.type.replace('_', ' ')}
                          </Badge>
                          <span className="text-xs font-semibold text-slate-600">
                            {Number(item.default_points)} poin
                          </span>
                        </div>

                        <p className="text-sm font-semibold text-slate-900 leading-relaxed">
                          {item.question}
                        </p>

                        {/* Tombol Intip Opsi Jawaban */}
                        {item.options && item.options.length > 0 && (
                          <div className="mt-2">
                            <button
                              type="button"
                              onClick={() => toggleExpandBankItem(item.id)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 hover:text-blue-800 transition cursor-pointer"
                            >
                              {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                              <span>{isExpanded ? 'Sembunyikan Opsi Jawaban' : 'Intip Pilihan Opsi & Kunci'}</span>
                            </button>

                            {isExpanded && (
                              <div className="mt-2 grid gap-1.5 sm:grid-cols-2 rounded-xl bg-slate-50 p-3 border border-slate-200">
                                {item.options.map((opt, oIdx) => (
                                  <div
                                    key={oIdx}
                                    className={`rounded-lg px-2.5 py-1.5 text-xs flex items-center justify-between ${
                                      opt.is_correct
                                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold'
                                        : 'bg-white text-slate-600 border border-slate-200'
                                    }`}
                                  >
                                    <span>
                                      {String.fromCharCode(65 + oIdx)}. {opt.option_text}
                                    </span>
                                    {opt.is_correct && <Check size={13} className="text-emerald-600 font-bold" />}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        {/* Pembahasan / Rubrik jika ada */}
                        {item.explanation && isExpanded && (
                          <p className="mt-2 text-[11px] text-slate-500 bg-amber-50/50 p-2 rounded-lg border border-amber-200">
                            <b>Rubrik / Pembahasan:</b> {item.explanation}
                          </p>
                        )}
                      </div>

                      {/* Tombol Aksi Tambahkan ke Kuis */}
                      <div className="shrink-0 pt-1">
                        {isAlreadyInQuiz ? (
                          <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500">
                            <CheckCircle2 size={14} className="text-emerald-600" />
                            Sudah di Kuis
                          </span>
                        ) : (
                          <Button
                            variant="secondary"
                            className="gap-1 text-xs font-bold text-blue-700 bg-blue-50/70 border-blue-200 hover:bg-blue-100"
                            onClick={async () => {
                              try {
                                await quizApi.teacher.addFromBank(quizId, item.id, Number(item.default_points))
                                await load()
                              } catch (e) {
                                setError(e instanceof Error ? e.message : 'Gagal menambahkan soal dari bank.')
                              }
                            }}
                          >
                            <Plus size={14} />
                            Tambahkan
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </Card>
      )}

      {/* TAB 4: HASIL & NILAI SISWA */}
      {tab === 'results' && <Results quizId={quizId} />}

      {/* Modals */}
      <QuizImportModal
        isOpen={showImport}
        onClose={() => setShowImport(false)}
        quizId={quizId}
        onImported={async () => {
          setShowImport(false)
          await load()
        }}
      />

      <AiQuestionGeneratorModal
        isOpen={showAiModal}
        onClose={() => setShowAiModal(false)}
        quizId={quizId}
        defaultTopic={q.title}
        subjectName={q.classroom?.teaching_assignment?.subject?.name}
        onImported={async () => {
          setShowAiModal(false)
          await load()
        }}
      />

      <style>{`
        .input {
          height: 42px;
          width: 100%;
          border: 1px solid #e2e8f0;
          border-radius: 12px;
          padding: 0 12px;
          font-size: 13px;
          background: white;
          color: #1e293b;
          outline: none;
          transition: border-color 0.15s ease;
        }
        .input:focus {
          border-color: #3b82f6;
        }
      `}</style>
    </AppShell>
  )
}

function Results({ quizId }: { quizId: number }) {
  const [items, setItems] = useState<any[]>([])

  useEffect(() => {
    quizApi.teacher.attempts(quizId).then((r) => setItems(r.data))
  }, [quizId])

  return (
    <Card className="overflow-hidden border-slate-200 shadow-2xs">
      <div className="border-b border-slate-100 p-5 bg-slate-50/60">
        <h3 className="font-bold text-base text-slate-900">Riwayat Pengerjaan & Nilai Siswa</h3>
        <p className="text-xs text-slate-500 mt-0.5">Daftar siswa yang telah mengerjakan ujian ini beserta nilai akhir.</p>
      </div>
      <div className="divide-y divide-slate-100">
        {items.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-400">Belum ada siswa yang mengerjakan kuis ini.</p>
        ) : (
          items.map((a) => (
            <div key={a.id} className="flex flex-wrap items-center gap-4 p-4 hover:bg-slate-50/50">
              <div className="min-w-0 flex-1">
                <p className="font-bold text-sm text-slate-900">{a.student?.name}</p>
                <p className="text-xs text-slate-500">
                  Percobaan ke-{a.attempt_no} • Status: <span className="font-semibold uppercase">{a.status}</span>
                </p>
              </div>
              <div className="text-right">
                <p className="text-base font-bold text-slate-900">{a.total_score ?? '—'}</p>
                <p className="text-[10px] text-slate-400 font-semibold uppercase">Nilai Akhir</p>
              </div>
              <Link to={`/teacher/quiz-attempts/${a.id}`}>
                <Button variant="secondary" size="sm" className="text-xs font-semibold">
                  Tinjau Jawaban
                </Button>
              </Link>
            </div>
          ))
        )}
      </div>
    </Card>
  )
}

function Field({
  label,
  helper,
  children,
}: {
  label: string
  helper?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <span className="mb-1 block text-xs font-bold text-slate-700">{label}</span>
      {children}
      {helper && <p className="mt-1 text-[11px] text-slate-500 leading-snug">{helper}</p>}
    </div>
  )
}

function Alert({ text }: { text: string }) {
  return (
    <div className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700 font-medium">
      {text}
    </div>
  )
}
