import { useEffect, useState } from 'react'
import { CalendarDays, Camera, CheckCircle2, Clock3, QrCode, ShieldCheck, X } from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import { Button, Card } from '@/components/ui'
import { apiRequest, ApiError } from '@/lib/api/client'
import { QRCodeScanner } from '@/components/shared/QRCodeScanner'
import { formatDateTime24, formatTime24 } from '@/lib/time'

type Session = {
  id: number
  title: string
  opens_at: string
  late_after?: string | null
  closes_at: string
  require_dynamic_qr: boolean
  require_selfie: boolean
  my_record?: { status: string; checked_in_at?: string }
}
type AttendanceRecord = {
  id: number
  status: string
  method: string
  checked_in_at?: string
  session?: { title: string; classroom?: { title: string } }
}
type Data<T> = { data: T }

export default function StudentAttendance() {
  const [scannerOpen, setScannerOpen] = useState(false)
  const [active, setActive] = useState<Session[]>([])
  const [history, setHistory] = useState<AttendanceRecord[]>([])
  const [historyLoading, setHistoryLoading] = useState(true)
  const [historyFromDate, setHistoryFromDate] = useState('')
  const [historyToDate, setHistoryToDate] = useState('')
  const [selected, setSelected] = useState<Session | null>(null)
  const [token, setToken] = useState('')
  const [selfie, setSelfie] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function load() {
    const sessions = await apiRequest<Data<Session[]>>('/student/attendance/active')
    setActive(sessions.data)
    if (!selected && sessions.data[0]) setSelected(sessions.data[0])
  }

  useEffect(() => {
    load().catch(cause => setError(cause instanceof Error ? cause.message : 'Gagal memuat absensi.'))
  }, [])

  useEffect(() => {
    let activeRequest = true
    const params = new URLSearchParams()
    if (historyFromDate) params.set('from_date', historyFromDate)
    if (historyToDate) params.set('to_date', historyToDate)
    setHistoryLoading(true)
    apiRequest<Data<AttendanceRecord[]>>(`/student/attendance/history${params.size ? `?${params}` : ''}`)
      .then(records => {
        if (activeRequest) setHistory(records.data)
      })
      .catch(cause => {
        if (activeRequest) setError(cause instanceof Error ? cause.message : 'Gagal memuat riwayat absensi.')
      })
      .finally(() => {
        if (activeRequest) setHistoryLoading(false)
      })
    return () => {
      activeRequest = false
    }
  }, [historyFromDate, historyToDate])

  async function checkIn() {
    if (!selected) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const formData = new FormData()
      if (token) formData.append('qr_token', token)
      if (selfie) formData.append('selfie', selfie)
      const response = await apiRequest<Data<{ status: string }>>(
        `/student/attendance/sessions/${selected.id}/check-in`,
        { method: 'POST', body: formData },
      )
      setMessage(`Absensi berhasil: ${response.data.status === 'late' ? 'Terlambat' : 'Hadir'}`)
      setToken('')
      setSelfie(null)
      try {
        await load()
      } catch {
        setError('Absensi berhasil dicatat, tetapi riwayat belum dapat diperbarui. Muat ulang halaman untuk melihat status terbaru.')
      }
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'Check-in gagal.')
    } finally {
      setBusy(false)
    }
  }

  return <AppShell title="Absensi">
    <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
      <div className="space-y-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-[.14em] text-blue-600">Attendance</p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight">Sesi aktif</h2>
          <p className="mt-1 text-sm text-slate-500">Check-in selama sesi absensi dibuka oleh guru.</p>
        </div>
        {message && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-700"><CheckCircle2 size={17} className="mr-2 inline" />{message}</div>}
        {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</div>}
        {!active.length
          ? <Card className="p-10 text-center"><ShieldCheck className="mx-auto text-slate-300" size={40} /><h3 className="mt-3 font-semibold">Tidak ada sesi aktif</h3><p className="mt-1 text-sm text-slate-500">Sesi absensi akan muncul ketika guru membukanya.</p></Card>
          : <div className="grid gap-4 md:grid-cols-2">{active.map(session =>
            <button key={session.id} onClick={() => { setSelected(session); setToken(''); setSelfie(null) }} className={`text-left ${selected?.id === session.id ? 'rounded-[18px] ring-2 ring-blue-500' : ''}`}>
              <Card className="h-full p-5">
                <div className="flex items-start justify-between"><div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><Clock3 size={18} /></div>{session.my_record && <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold text-emerald-700">{session.my_record.status.toUpperCase()}</span>}</div>
                <h3 className="mt-4 font-semibold">{session.title}</h3>
                <p className="mt-1 text-xs text-slate-500">Tutup {formatTime24(session.closes_at)}</p>
                <div className="mt-4 flex flex-wrap gap-1.5 text-[10px] font-semibold text-slate-500">{session.require_dynamic_qr && <span className="rounded-md bg-slate-100 px-2 py-1">QR</span>}{session.require_selfie && <span className="rounded-md bg-slate-100 px-2 py-1">SELFIE</span>}</div>
              </Card>
            </button>,
          )}</div>}
        <Card className="flex h-[min(55vh,560px)] min-h-[280px] flex-col overflow-hidden border border-slate-200 bg-white p-0 shadow-xs">
          <div className="shrink-0 border-b border-slate-100 px-5 py-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="font-semibold">Riwayat kehadiran</h3>
                <p className="mt-1 text-xs text-slate-500">{history.length} catatan</p>
              </div>
              {(historyFromDate || historyToDate) && <button
                type="button"
                onClick={() => { setHistoryFromDate(''); setHistoryToDate('') }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900"
              ><X size={14} />Reset</button>}
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <CalendarDays size={14} className="shrink-0 text-slate-400" />
                <span className="w-10 shrink-0">Dari</span>
                <input
                  type="date"
                  value={historyFromDate}
                  max={historyToDate || undefined}
                  onChange={event => setHistoryFromDate(event.target.value)}
                  aria-label="Tanggal awal riwayat absensi"
                  className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                />
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <CalendarDays size={14} className="shrink-0 text-slate-400" />
                <span className="w-10 shrink-0">Sampai</span>
                <input
                  type="date"
                  value={historyToDate}
                  min={historyFromDate || undefined}
                  onChange={event => setHistoryToDate(event.target.value)}
                  aria-label="Tanggal akhir riwayat absensi"
                  className="h-9 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2 text-xs"
                />
              </label>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" aria-label="Daftar riwayat kehadiran">
            {historyLoading
              ? <div className="p-8 text-center text-sm text-slate-400">Memuat riwayat absensi...</div>
              : history.length
                ? history.map(record => <div key={record.id} className="flex items-center justify-between gap-4 border-b border-slate-100 px-5 py-4 last:border-0"><div className="min-w-0"><b className="block truncate text-sm">{record.session?.title}</b><p className="mt-1 text-xs text-slate-500">{record.session?.classroom?.title} • {record.checked_in_at ? formatDateTime24(record.checked_in_at) : '-'}</p></div><span className={`shrink-0 rounded-full px-2 py-1 text-[10px] font-bold ${record.status === 'present' ? 'bg-emerald-50 text-emerald-700' : record.status === 'late' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-600'}`}>{attendanceStatus(record.status)}</span></div>)
                : <div className="p-8 text-center text-sm text-slate-500">{historyFromDate || historyToDate ? 'Tidak ada riwayat pada rentang tanggal ini.' : 'Belum ada riwayat.'}</div>}
          </div>
        </Card>
      </div>
      <div>{selected && <Card className="sticky top-28 p-5">
        <p className="text-xs font-bold uppercase tracking-[.14em] text-slate-400">Check-in</p>
        <h3 className="mt-1 text-lg font-semibold">{selected.title}</h3>
        {selected.my_record
          ? <div className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-700"><CheckCircle2 size={18} className="mr-2 inline" />Anda sudah tercatat <b>{selected.my_record.status}</b>.</div>
          : <div className="mt-5 space-y-4">
            {selected.require_dynamic_qr && <div><label className="block"><span className="text-xs font-semibold text-slate-600"><QrCode size={14} className="mr-1 inline" />Dynamic QR / code</span><input value={token} onChange={event => setToken(event.target.value.toUpperCase())} placeholder="Scan QR atau masukkan kode" className="mt-2 w-full rounded-xl border border-slate-200 px-3 py-3 font-mono text-sm uppercase tracking-widest" /></label><Button variant="secondary" className="mt-2 w-full" onClick={() => setScannerOpen(true)}><QrCode size={16} />Scan QR dengan Kamera</Button></div>}
            {selected.require_selfie && <label className="block rounded-xl border border-dashed border-slate-300 p-4 text-center"><Camera className="mx-auto text-slate-400" size={28} /><span className="mt-2 block text-sm font-semibold">Ambil selfie</span><span className="text-xs text-slate-400">Kamera depan disarankan</span><input type="file" accept="image/*" capture="user" className="mt-3 block w-full text-xs" onChange={event => setSelfie(event.target.files?.[0] ?? null)} /></label>}
            <Button className="w-full" disabled={busy || (selected.require_dynamic_qr && !token) || (selected.require_selfie && !selfie)} onClick={checkIn}>{busy ? 'Memverifikasi...' : 'Kirim Absensi'}</Button>
          </div>}
      </Card>}</div>
    </div>
    <QRCodeScanner open={scannerOpen} onClose={() => setScannerOpen(false)} onScan={value => setToken(value)} />
  </AppShell>
}

function attendanceStatus(status: string) {
  if (status === 'present') return 'HADIR'
  if (status === 'late') return 'TERLAMBAT'
  if (status === 'sick') return 'SAKIT'
  if (status === 'excused') return 'IZIN'
  if (status === 'absent') return 'ALPA'
  return status.toUpperCase()
}
