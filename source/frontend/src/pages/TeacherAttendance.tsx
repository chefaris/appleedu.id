import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock3,
  Play,
  Plus,
  QrCode,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  UserCheck,
  Users,
  X,
} from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import { Badge, Button, Card } from '@/components/ui'
import { apiRequest, ApiError } from '@/lib/api/client'
import { DynamicQRCode } from '@/components/shared/DynamicQRCode'

type Classroom = {
  id: number
  title: string
  teaching_assignment?: { subject?: { name: string }; class_group?: { name: string } }
}
type Session = {
  id: number
  title: string
  status: string
  opens_at: string
  late_after?: string | null
  closes_at: string
  allow_manual: boolean
  require_dynamic_qr: boolean
  qr_rotation_seconds: number
  require_selfie: boolean
  records_count?: number
  classroom?: Classroom
}
type Student = { id: number; name: string; username: string }
type AttendanceRow = {
  id: number
  student_id: number
  status: string
  method: string
  checked_in_at?: string | null
  distance_meters?: number | null
  selfie_path?: string | null
  student?: Student
}
type Detail = {
  session: Session
  roster: { student: Student; record?: AttendanceRow | null }[]
  summary: Record<string, number>
}
type Data<T> = { data: T }

function toIso(v: string) {
  return v ? new Date(v).toISOString() : undefined
}
function localValue(date: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}T${p(date.getHours())}:${p(date.getMinutes())}`
}

export default function TeacherAttendance() {
  const [classes, setClasses] = useState<Classroom[]>([])
  const [sessions, setSessions] = useState<Session[]>([])
  const [selectedId, setSelectedId] = useState<number | undefined>()
  const [detail, setDetail] = useState<Detail | null>(null)
  const [qr, setQr] = useState<{ token: string; expires_at: string; rotation_seconds: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [qrError, setQrError] = useState('')
  const [showCreateModal, setShowCreateModal] = useState(false)
  const [searchRoster, setSearchRoster] = useState('')
  const [filterStatus, setFilterStatus] = useState<string>('all')

  const selectedIdRef = useRef(selectedId)
  const detailRequest = useRef(0)
  const qrRequest = useRef(0)
  selectedIdRef.current = selectedId

  // Form Buat Sesi Cepat
  const now = new Date()
  const close = new Date(Date.now() + 60 * 60 * 1000)
  const late = new Date(Date.now() + 15 * 60 * 1000)
  const [durationMinutes, setDurationMinutes] = useState(60)
  const [form, setForm] = useState({
    classroom_id: '',
    title: 'Presensi Pertemuan Hari Ini',
    opens_at: localValue(now),
    late_after: localValue(late),
    closes_at: localValue(close),
    allow_manual: true,
    require_dynamic_qr: true,
    qr_rotation_seconds: '30',
    require_selfie: false,
  })

  const selected = useMemo(() => sessions.find((s) => s.id === selectedId), [sessions, selectedId])

  async function load() {
    const [c, s] = await Promise.all([
      apiRequest<Data<Classroom[]>>('/teacher/attendance/classrooms'),
      apiRequest<Data<Session[]>>('/teacher/attendance/sessions'),
    ])
    setClasses(c.data)
    setSessions(s.data)
    if (!form.classroom_id && c.data[0]) {
      setForm((v) => ({ ...v, classroom_id: String(c.data[0].id) }))
    }
    if (!selectedId && s.data[0]) {
      setSelectedId(s.data[0].id)
    }
  }

  async function loadDetail(id: number) {
    const request = ++detailRequest.current
    const r = await apiRequest<Data<Detail>>(`/teacher/attendance/sessions/${id}`)
    if (request === detailRequest.current && id === selectedIdRef.current) {
      setDetail(r.data)
    }
  }

  async function loadQr(id: number) {
    const request = ++qrRequest.current
    try {
      const r = await apiRequest<Data<{ token: string; expires_at: string; rotation_seconds: number }>>(
        `/teacher/attendance/sessions/${id}/qr`
      )
      if (request === qrRequest.current && id === selectedIdRef.current) {
        setQr(r.data)
        setQrError('')
      }
    } catch (e) {
      if (request === qrRequest.current && id === selectedIdRef.current) {
        setQr(null)
        setQrError(e instanceof Error ? e.message : 'Gagal memuat QR sesi.')
      }
    }
  }

  useEffect(() => {
    load().catch((e) => setError(e instanceof Error ? e.message : 'Gagal memuat data absensi.'))
  }, [])

  useEffect(() => {
    setDetail(null)
    setQr(null)
    setQrError('')
    setError('')
    if (selectedId) {
      loadDetail(selectedId).catch((e) => setError(e instanceof Error ? e.message : 'Gagal memuat detail sesi.'))
      if (selected?.require_dynamic_qr) {
        loadQr(selectedId)
      }
    }
    return () => {
      detailRequest.current++
      qrRequest.current++
    }
  }, [selectedId, selected?.require_dynamic_qr])

  useEffect(() => {
    if (!selectedId || !selected?.require_dynamic_qr || selected.status !== 'open') return
    const t = setInterval(() => loadQr(selectedId), 5000)
    return () => clearInterval(t)
  }, [selectedId, selected?.require_dynamic_qr, selected?.status])

  // Hitung ulang waktu berdasarkan preset durasi
  function applyDurationPreset(mins: number) {
    setDurationMinutes(mins)
    const start = new Date()
    const l = new Date(Date.now() + Math.min(15, Math.floor(mins / 2)) * 60 * 1000)
    const end = new Date(Date.now() + mins * 60 * 1000)
    setForm((v) => ({
      ...v,
      opens_at: localValue(start),
      late_after: localValue(l),
      closes_at: localValue(end),
    }))
  }

  async function create() {
    setError('')
    const opens = new Date(form.opens_at).getTime()
    const closes = new Date(form.closes_at).getTime()
    const lateAfter = form.late_after ? new Date(form.late_after).getTime() : null
    if (!form.classroom_id) {
      setError('Pilih kelas sebelum membuat sesi.')
      return
    }
    if (!Number.isFinite(opens) || !Number.isFinite(closes) || closes <= opens) {
      setError('Waktu tutup harus setelah waktu buka.')
      return
    }
    if (lateAfter !== null && (!Number.isFinite(lateAfter) || lateAfter < opens || lateAfter > closes)) {
      setError('Batas terlambat harus berada di antara waktu buka dan tutup.')
      return
    }
    setBusy(true)
    try {
      const body = {
        ...form,
        classroom_id: Number(form.classroom_id),
        opens_at: toIso(form.opens_at),
        late_after: form.late_after ? toIso(form.late_after) : null,
        closes_at: toIso(form.closes_at),
        qr_rotation_seconds: Number(form.qr_rotation_seconds),
      }
      const r = await apiRequest<Data<Session>>('/teacher/attendance/sessions', {
        method: 'POST',
        body: JSON.stringify(body),
      })
      await load()
      setSelectedId(r.data.id)
      setShowCreateModal(false)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal membuat sesi')
    } finally {
      setBusy(false)
    }
  }

  async function action(kind: 'start' | 'close') {
    if (!selectedId) return
    setBusy(true)
    setError('')
    try {
      await apiRequest(`/teacher/attendance/sessions/${selectedId}/${kind}`, {
        method: 'POST',
        body: JSON.stringify({}),
      })
      await load()
      await loadDetail(selectedId)
      if (kind === 'start') await loadQr(selectedId)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : `Gagal ${kind === 'start' ? 'memulai' : 'menutup'} sesi.`)
    } finally {
      setBusy(false)
    }
  }

  async function manual(studentId: number, status: string) {
    if (!selectedId) return
    setBusy(true)
    setError('')
    try {
      await apiRequest(`/teacher/attendance/sessions/${selectedId}/records`, {
        method: 'PUT',
        body: JSON.stringify({ student_id: studentId, status }),
      })
      await loadDetail(selectedId)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Gagal memperbarui presensi siswa.')
    } finally {
      setBusy(false)
    }
  }

  // Filter daftar siswa
  const filteredRoster = useMemo(() => {
    if (!detail?.roster) return []
    let list = detail.roster
    if (searchRoster.trim()) {
      const q = searchRoster.toLowerCase()
      list = list.filter(
        (r) => r.student.name.toLowerCase().includes(q) || r.student.username.toLowerCase().includes(q)
      )
    }
    if (filterStatus === 'present') {
      list = list.filter((r) => r.record?.status === 'present' || r.record?.status === 'late')
    } else if (filterStatus === 'unmarked') {
      list = list.filter((r) => !r.record?.status || r.record.status === 'absent')
    } else if (filterStatus === 'excused') {
      list = list.filter((r) => r.record?.status === 'sick' || r.record?.status === 'permission')
    }
    return list
  }, [detail?.roster, searchRoster, filterStatus])

  const totalSiswa = detail?.roster.length ?? 0
  const hadirCount = (detail?.summary.present ?? 0) + (detail?.summary.late ?? 0)
  const terlambatCount = detail?.summary.late ?? 0
  const izinSakitCount = (detail?.summary.sick ?? 0) + (detail?.summary.permission ?? 0)
  const belumCount = Math.max(0, totalSiswa - hadirCount - izinSakitCount)

  return (
    <AppShell title="Absensi">
      {/* Top Header & Session Switcher Bar */}
      <div className="mb-3.5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200/80 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">Presensi & Kehadiran Kelas</h1>
            {selected && (
              <Badge tone={selected.status === 'open' ? 'green' : selected.status === 'closed' ? 'slate' : 'amber'}>
                {selected.status === 'open'
                  ? 'Sesi Berjalan'
                  : selected.status === 'closed'
                  ? 'Sesi Selesai'
                  : 'Sesi Draft'}
              </Badge>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            Absensi digital via Dynamic QR, kode token 6 digit, atau input manual guru secara realtime.
          </p>
        </div>

        {/* Action Controls di Kanan Atas */}
        <div className="flex items-center gap-2">
          {/* Dropdown Pemilih Sesi */}
          {sessions.length > 0 && (
            <div className="relative min-w-[220px] sm:min-w-[260px]">
              <select
                value={selectedId || 0}
                onChange={(e) => setSelectedId(Number(e.target.value))}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 pr-8 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 shadow-2xs truncate"
              >
                {sessions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title} ({s.status === 'open' ? 'Aktif' : s.status === 'closed' ? 'Selesai' : 'Draft'}) • {s.classroom?.teaching_assignment?.class_group?.name || 'Kelas'}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Tombol Buat Sesi Baru */}
          <Button
            size="sm"
            onClick={() => setShowCreateModal((v) => !v)}
            className="h-9 text-xs font-semibold whitespace-nowrap px-3 shadow-2xs"
          >
            <Plus size={14} className="mr-1" />
            {showCreateModal ? 'Tutup Form' : 'Buka Sesi Baru'}
          </Button>
        </div>
      </div>

      {error && (
        <div className="mb-3 rounded-xl border border-red-200 bg-red-50 p-2.5 text-xs text-red-700 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <AlertCircle size={14} className="shrink-0" />
            <span>{error}</span>
          </div>
          <button onClick={() => setError('')} className="text-red-500 hover:text-red-700">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Form Buat Sesi Baru (Simpel & Cepat) */}
      {showCreateModal && (
        <Card className="mb-4 p-4 border border-blue-200 bg-blue-50/40 shadow-xs">
          <div className="flex items-center justify-between pb-2 mb-3 border-b border-blue-100">
            <div className="flex items-center gap-2">
              <div className="grid h-7 w-7 place-items-center rounded-lg bg-blue-600 text-white shadow-2xs">
                <Sparkles size={14} />
              </div>
              <h3 className="text-sm font-bold text-slate-900">Buka Sesi Presensi Cepat (1-Klik)</h3>
            </div>
            <button
              onClick={() => setShowCreateModal(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X size={16} />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Pilih Kelas</label>
              <select
                value={form.classroom_id}
                onChange={(e) => setForm({ ...form, classroom_id: e.target.value })}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 outline-none focus:border-blue-500 shadow-2xs truncate"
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

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Judul Sesi</label>
              <input
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="h-9 w-full rounded-xl border border-slate-200 px-3 text-xs outline-none focus:border-blue-500 shadow-2xs"
                placeholder="Presensi Pertemuan..."
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">Durasi Cepat</label>
              <div className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white p-0.5 shadow-2xs">
                {[30, 45, 60, 90].map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => applyDurationPreset(mins)}
                    className={`flex-1 rounded-lg py-1 text-[11px] font-semibold transition ${
                      durationMinutes === mins
                        ? 'bg-blue-600 text-white shadow-2xs'
                        : 'text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Button
                disabled={busy || !classes.length}
                onClick={create}
                className="w-full h-9 text-xs font-semibold"
              >
                {busy ? 'Menyiapkan...' : 'Buka Sesi Sekarang'}
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Main Workspace (Side-by-Side: QR Display & Quick Roster Table) */}
      {!selected ? (
        <Card className="p-12 text-center text-xs text-slate-500 border-dashed shadow-none">
          <Clock3 className="mx-auto text-slate-300 mb-2" size={32} />
          <p className="font-semibold text-slate-800 text-sm">Belum ada sesi absensi</p>
          <p className="mt-1 text-slate-400">
            Klik tombol <b>"Buka Sesi Baru"</b> di atas untuk mulai mencatat kehadiran siswa.
          </p>
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[330px_1fr] items-start">
          {/* Kolom Kiri: Display QR Code & Mini Stats */}
          <div className="space-y-3">
            {/* Card QR Code / Kode Token */}
            <Card className="p-4 border border-slate-200/90 shadow-2xs text-center flex flex-col items-center justify-between">
              <div className="w-full flex items-center justify-between pb-2 border-b border-slate-100 mb-2">
                <span className="text-xs font-bold text-slate-800">
                  {selected.classroom?.teaching_assignment?.class_group?.name || 'Kelas Digital'}
                </span>
                <span className="text-[11px] font-mono text-slate-500">
                  {new Date(selected.opens_at).toLocaleDateString('id-ID', { day: '2-digit', month: 'short' })}
                </span>
              </div>

              {selected.status === 'open' && selected.require_dynamic_qr ? (
                <div className="flex flex-col items-center py-1">
                  <div className="p-2 rounded-2xl bg-white border border-slate-100 shadow-sm">
                    <DynamicQRCode value={qr?.token} size={160} />
                  </div>
                  <div className="mt-2.5">
                    <span className="text-[10px] uppercase font-bold tracking-widest text-slate-400 block">
                      Kode Token Manual
                    </span>
                    <span className="text-2xl font-black font-mono tracking-widest text-blue-700 block mt-0.5">
                      {qr?.token ?? '------'}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center gap-1 text-[10px] text-slate-400">
                    <Clock3 size={11} />
                    <span>Berganti tiap {qr?.rotation_seconds ?? selected.qr_rotation_seconds} detik</span>
                  </div>
                </div>
              ) : selected.status === 'open' ? (
                <div className="py-8">
                  <UserCheck size={36} className="mx-auto text-emerald-600 mb-2" />
                  <p className="text-xs font-bold text-slate-800">Sesi Manual Aktif</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Tandai kehadiran siswa secara langsung di tabel sebelah kanan.
                  </p>
                </div>
              ) : (
                <div className="py-8">
                  <CheckCircle2 size={36} className="mx-auto text-slate-400 mb-2" />
                  <p className="text-xs font-bold text-slate-800">Sesi Telah Selesai</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Ditutup pada {new Date(selected.closes_at).toLocaleTimeString('id-ID')}
                  </p>
                </div>
              )}

              {/* Action Bar Sesi: Segarkan & Tutup Sesi yang Proper */}
              <div className="w-full pt-3 mt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => {
                    loadDetail(selected.id)
                    if (selected.require_dynamic_qr) loadQr(selected.id)
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition"
                  title="Segarkan data presensi"
                >
                  <RefreshCw size={12} className={busy ? 'animate-spin' : ''} />
                  <span>Segarkan</span>
                </button>

                {selected.status === 'open' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => action('close')}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-bold text-red-700 shadow-2xs hover:bg-red-100 hover:border-red-300 transition active:scale-95 disabled:opacity-50"
                  >
                    <Square size={12} className="fill-red-600 text-red-600" />
                    <span>Tutup Sesi Presensi</span>
                  </button>
                )}

                {selected.status === 'draft' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => action('start')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-emerald-700 transition active:scale-95 disabled:opacity-50"
                  >
                    <Play size={12} className="fill-white text-white" />
                    <span>Mulai Sesi Sekarang</span>
                  </button>
                )}

                {selected.status === 'closed' && (
                  <span className="text-[11px] font-semibold text-slate-400 py-1">
                    Sesi Telah Selesai
                  </span>
                )}
              </div>
            </Card>

            {/* 4 Kartu Mini Stats (Grid 2x2) */}
            <div className="grid grid-cols-2 gap-2">
              <div className="p-2.5 rounded-xl bg-white border border-slate-200/90 shadow-2xs flex items-center gap-2.5">
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600">
                  <Users size={15} />
                </div>
                <div>
                  <span className="text-base font-bold font-mono text-slate-900 block leading-none">
                    {totalSiswa}
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium">Total Siswa</span>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-white border border-slate-200/90 shadow-2xs flex items-center gap-2.5">
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-emerald-50 text-emerald-600">
                  <UserCheck size={15} />
                </div>
                <div>
                  <span className="text-base font-bold font-mono text-emerald-700 block leading-none">
                    {hadirCount}
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium">Hadir</span>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-white border border-slate-200/90 shadow-2xs flex items-center gap-2.5">
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-600">
                  <Clock3 size={15} />
                </div>
                <div>
                  <span className="text-base font-bold font-mono text-amber-700 block leading-none">
                    {terlambatCount}
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium">Terlambat</span>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-white border border-slate-200/90 shadow-2xs flex items-center gap-2.5">
                <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-red-50 text-red-600">
                  <AlertCircle size={15} />
                </div>
                <div>
                  <span className="text-base font-bold font-mono text-red-700 block leading-none">
                    {belumCount}
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium">Belum Absen</span>
                </div>
              </div>
            </div>
          </div>

          {/* Kolom Kanan: Tabel Presensi Cepat Siswa (Quick 1-Click Marking) */}
          <Card className="p-0 border border-slate-200/90 shadow-2xs overflow-hidden">
            {/* Header Toolbar Tabel */}
            <div className="p-3 border-b border-slate-100 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between bg-slate-50/60">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800">Daftar Siswa</span>
                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                  {filteredRoster.length} Siswa
                </span>
              </div>

              <div className="flex items-center gap-2">
                {/* Search */}
                <div className="relative">
                  <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchRoster}
                    onChange={(e) => setSearchRoster(e.target.value)}
                    placeholder="Cari siswa..."
                    className="h-7.5 w-36 sm:w-44 rounded-lg border border-slate-200 bg-white pl-7 pr-2.5 text-xs outline-none focus:border-blue-500"
                  />
                </div>

                {/* Filter Status Pills */}
                <div className="flex items-center rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] shadow-2xs">
                  <button
                    type="button"
                    onClick={() => setFilterStatus('all')}
                    className={`rounded px-2 py-0.5 font-semibold transition ${
                      filterStatus === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterStatus('present')}
                    className={`rounded px-2 py-0.5 font-semibold transition ${
                      filterStatus === 'present' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Hadir
                  </button>
                  <button
                    type="button"
                    onClick={() => setFilterStatus('unmarked')}
                    className={`rounded px-2 py-0.5 font-semibold transition ${
                      filterStatus === 'unmarked' ? 'bg-red-600 text-white' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Belum
                  </button>
                </div>
              </div>
            </div>

            {/* Tabel Siswa dengan Scroll Mandiri */}
            <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50/90 border-b border-slate-100 text-left text-[10px] font-bold uppercase tracking-wider text-slate-400 sticky top-0 z-10 backdrop-blur-xs">
                  <tr>
                    <th className="px-3.5 py-2.5">Siswa</th>
                    <th className="px-2.5 py-2.5 text-center">Status</th>
                    <th className="hidden sm:table-cell px-2.5 py-2.5">Waktu & Metode</th>
                    <th className="px-3 py-2.5 text-right">Ubah Presensi Cepat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRoster.map((r) => {
                    const status = r.record?.status || 'unmarked'
                    return (
                      <tr key={r.student.id} className="hover:bg-slate-50/70 transition">
                        {/* Nama Siswa */}
                        <td className="px-3.5 py-2">
                          <p className="font-semibold text-slate-900 text-xs truncate max-w-[180px]">
                            {r.student.name}
                          </p>
                          <p className="text-[10px] text-slate-400 font-mono truncate">{r.student.username}</p>
                        </td>

                        {/* Status Badge */}
                        <td className="px-2.5 py-2 text-center whitespace-nowrap">
                          {status === 'present' ? (
                            <span className="rounded-full bg-emerald-50 text-emerald-700 px-2 py-0.5 text-[10px] font-bold border border-emerald-100">
                              Hadir
                            </span>
                          ) : status === 'late' ? (
                            <span className="rounded-full bg-amber-50 text-amber-700 px-2 py-0.5 text-[10px] font-bold border border-amber-100">
                              Terlambat
                            </span>
                          ) : status === 'sick' ? (
                            <span className="rounded-full bg-blue-50 text-blue-700 px-2 py-0.5 text-[10px] font-bold border border-blue-100">
                              Sakit
                            </span>
                          ) : status === 'permission' ? (
                            <span className="rounded-full bg-purple-50 text-purple-700 px-2 py-0.5 text-[10px] font-bold border border-purple-100">
                              Izin
                            </span>
                          ) : status === 'dispensation' ? (
                            <span className="rounded-full bg-cyan-50 text-cyan-700 px-2 py-0.5 text-[10px] font-bold border border-cyan-100">
                              Dispen
                            </span>
                          ) : (
                            <span className="rounded-full bg-slate-100 text-slate-500 px-2 py-0.5 text-[10px] font-medium">
                              Belum Absen
                            </span>
                          )}
                        </td>

                        {/* Waktu & Metode */}
                        <td className="hidden sm:table-cell px-2.5 py-2 text-slate-500 text-[11px] whitespace-nowrap">
                          {r.record?.checked_in_at ? (
                            <div>
                              <span>{new Date(r.record.checked_in_at).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                              <span className="text-[10px] text-slate-400 ml-1">({r.record.method})</span>
                            </div>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                        </td>

                        {/* Quick 1-Click Action Buttons */}
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="Hadir"
                              disabled={!selected.allow_manual || busy}
                              onClick={() => manual(r.student.id, 'present')}
                              className={`h-6 w-6 rounded-md text-[10px] font-bold transition ${
                                status === 'present'
                                  ? 'bg-emerald-600 text-white shadow-2xs'
                                  : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200/60'
                              }`}
                            >
                              H
                            </button>
                            <button
                              type="button"
                              title="Terlambat"
                              disabled={!selected.allow_manual || busy}
                              onClick={() => manual(r.student.id, 'late')}
                              className={`h-6 w-6 rounded-md text-[10px] font-bold transition ${
                                status === 'late'
                                  ? 'bg-amber-600 text-white shadow-2xs'
                                  : 'bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200/60'
                              }`}
                            >
                              T
                            </button>
                            <button
                              type="button"
                              title="Sakit"
                              disabled={!selected.allow_manual || busy}
                              onClick={() => manual(r.student.id, 'sick')}
                              className={`h-6 w-6 rounded-md text-[10px] font-bold transition ${
                                status === 'sick'
                                  ? 'bg-blue-600 text-white shadow-2xs'
                                  : 'bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200/60'
                              }`}
                            >
                              S
                            </button>
                            <button
                              type="button"
                              title="Izin"
                              disabled={!selected.allow_manual || busy}
                              onClick={() => manual(r.student.id, 'permission')}
                              className={`h-6 w-6 rounded-md text-[10px] font-bold transition ${
                                status === 'permission'
                                  ? 'bg-purple-600 text-white shadow-2xs'
                                  : 'bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200/60'
                              }`}
                            >
                              I
                            </button>
                            <button
                              type="button"
                              title="Alpa / Belum"
                              disabled={!selected.allow_manual || busy}
                              onClick={() => manual(r.student.id, 'absent')}
                              className={`h-6 w-6 rounded-md text-[10px] font-bold transition ${
                                status === 'absent'
                                  ? 'bg-red-600 text-white shadow-2xs'
                                  : 'bg-slate-100 text-slate-600 hover:bg-red-50 hover:text-red-600 border border-slate-200/60'
                              }`}
                            >
                              A
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  )
}
