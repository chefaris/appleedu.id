import { useMemo, useState } from 'react'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  GraduationCap,
  Loader2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react'
import { Button, Card, Input } from '@/components/ui'
import { academicApi, type ClassGroup, type Enrollment } from './api'

interface BulkPromotionModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess: () => void
  classes: ClassGroup[]
  enrollments: Enrollment[]
}

export default function BulkPromotionModal({
  isOpen,
  onClose,
  onSuccess,
  classes,
  enrollments,
}: BulkPromotionModalProps) {
  const [sourceClassId, setSourceClassId] = useState<number | ''>('')
  const [action, setAction] = useState<'promote' | 'graduate'>('promote')
  const [targetClassId, setTargetClassId] = useState<number | ''>('')
  const [enrolledAt, setEnrolledAt] = useState(() => new Date().toISOString().slice(0, 10))
  const [markPreviousCompleted, setMarkPreviousCompleted] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<{ message: string; affected_count: number } | null>(null)

  // Hitung jumlah siswa aktif di rombel terpilih
  const activeStudentCount = useMemo(() => {
    if (!sourceClassId) return 0
    return enrollments.filter(
      (e) => e.class_group_id === Number(sourceClassId) && e.status === 'active'
    ).length
  }, [sourceClassId, enrollments])

  const targetClassOptions = useMemo(() => {
    return classes.filter((c) => c.id !== Number(sourceClassId))
  }, [classes, sourceClassId])

  if (!isOpen) return null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!sourceClassId) {
      setError('Silakan pilih rombel asal terlebih dahulu.')
      return
    }
    if (activeStudentCount === 0) {
      setError('Tidak ada siswa aktif yang ditemukan pada rombel ini.')
      return
    }
    if (action === 'promote' && !targetClassId) {
      setError('Silakan pilih rombel tujuan kenaikan kelas.')
      return
    }

    setSubmitting(true)
    setError('')
    setResult(null)

    try {
      const res = await academicApi.bulkPromote({
        source_class_group_id: Number(sourceClassId),
        action,
        target_class_group_id: action === 'promote' ? Number(targetClassId) : null,
        enrolled_at: enrolledAt,
        mark_previous_completed: markPreviousCompleted,
      })

      setResult({
        message: res.data.message,
        affected_count: res.data.affected_count,
      })
      onSuccess()
    } catch (err: any) {
      setError(err?.message || 'Gagal memproses kenaikan kelas / kelulusan massal.')
    } finally {
      setSubmitting(false)
    }
  }

  function handleReset() {
    setSourceClassId('')
    setAction('promote')
    setTargetClassId('')
    setError('')
    setResult(null)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 p-4 sm:p-6 backdrop-blur-xs flex justify-center items-start">
      <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden my-6 sm:my-8 animate-in fade-in zoom-in-95 duration-150">
        {/* Header Modal */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-slate-50/80">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white shadow-xs">
              <TrendingUp size={20} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Kenaikan Kelas &amp; Kelulusan Massal
              </h3>
              <p className="text-xs text-slate-500">
                Pindahkan seluruh siswa ke rombel baru atau luluskan 1 angkatan sekaligus.
              </p>
            </div>
          </div>
          <button
            onClick={handleReset}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-200/60 hover:text-slate-700 transition"
          >
            <X size={18} />
          </button>
        </div>

        {result ? (
          <div className="p-6 text-center space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
              <CheckCircle2 size={32} />
            </div>
            <div>
              <h4 className="text-base font-bold text-slate-900">Eksekusi Berhasil!</h4>
              <p className="text-xs text-slate-600 mt-1">{result.message}</p>
            </div>
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3 text-xs font-semibold text-emerald-800">
              Total {result.affected_count} data siswa berhasil diperbarui secara otomatis.
            </div>
            <div className="pt-2">
              <Button onClick={handleReset} className="w-full">
                Selesai &amp; Tutup
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            {error && (
              <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
                <AlertCircle size={16} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Step 1: Pilih Rombel Asal */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                1. Pilih Rombel Asal
              </label>
              <select
                value={sourceClassId}
                onChange={(e) => {
                  setSourceClassId(e.target.value ? Number(e.target.value) : '')
                  setTargetClassId('')
                }}
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs outline-none focus:border-blue-500 bg-white"
                required
              >
                <option value="">-- Pilih Rombel Asal Siswa --</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} {cls.academic_year?.name ? `(${cls.academic_year.name})` : ''}
                  </option>
                ))}
              </select>

              {sourceClassId !== '' && (
                <div className="mt-2 flex items-center justify-between rounded-lg bg-blue-50/70 border border-blue-100 px-3 py-2 text-xs text-blue-800">
                  <span className="flex items-center gap-1.5 font-medium">
                    <Users size={14} className="text-blue-600" />
                    Siswa Aktif di Rombel Ini:
                  </span>
                  <span className="font-bold rounded-md bg-blue-600 px-2 py-0.5 text-white text-[11px]">
                    {activeStudentCount} Siswa
                  </span>
                </div>
              )}
            </div>

            {/* Step 2: Pilih Tipe Aksi */}
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                2. Pilih Tindakan
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setAction('promote')}
                  className={`flex flex-col items-start p-3 rounded-xl border text-left transition ${
                    action === 'promote'
                      ? 'border-blue-600 bg-blue-50/50 text-blue-900 ring-2 ring-blue-600/20'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <TrendingUp size={16} className={action === 'promote' ? 'text-blue-600' : 'text-slate-400'} />
                    <span className="text-xs font-bold">Naikkan Kelas</span>
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1">
                    Pindahkan seluruh siswa ke kelas tingkat berikutnya (X → XI, XI → XII).
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setAction('graduate')}
                  className={`flex flex-col items-start p-3 rounded-xl border text-left transition ${
                    action === 'graduate'
                      ? 'border-indigo-600 bg-indigo-50/50 text-indigo-900 ring-2 ring-indigo-600/20'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <GraduationCap size={16} className={action === 'graduate' ? 'text-indigo-600' : 'text-slate-400'} />
                    <span className="text-xs font-bold">Luluskan Siswa</span>
                  </div>
                  <span className="text-[10px] text-slate-500 mt-1">
                    Khusus siswa kelas XII tamat sekolah (masuk ke Arsip Alumni).
                  </span>
                </button>
              </div>
            </div>

            {/* Step 3: Jika Naik Kelas, pilih Target & Tanggal */}
            {action === 'promote' && (
              <div className="space-y-3 rounded-xl border border-blue-100 bg-blue-50/30 p-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center gap-1.5">
                    <ArrowRight size={14} className="text-blue-600" />
                    3. Rombel Baru Tujuan Kenaikan Kelas
                  </label>
                  <select
                    value={targetClassId}
                    onChange={(e) => setTargetClassId(e.target.value ? Number(e.target.value) : '')}
                    className="w-full rounded-xl border border-slate-200 p-2.5 text-xs outline-none focus:border-blue-500 bg-white"
                    required
                  >
                    <option value="">-- Pilih Rombel Baru (Tahun Ajaran Baru) --</option>
                    {targetClassOptions.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        {cls.name} {cls.academic_year?.name ? `(${cls.academic_year.name})` : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Tanggal Masuk Rombel Baru
                    </label>
                    <Input
                      type="date"
                      value={enrolledAt}
                      onChange={(e) => setEnrolledAt(e.target.value)}
                      required
                    />
                  </div>
                  <div className="flex items-center pt-5">
                    <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 select-none">
                      <input
                        type="checkbox"
                        checked={markPreviousCompleted}
                        onChange={(e) => setMarkPreviousCompleted(e.target.checked)}
                        className="rounded text-blue-600"
                      />
                      <span>Tandai rombel lama sebagai <b>Selesai (Completed)</b></span>
                    </label>
                  </div>
                </div>
              </div>
            )}

            {action === 'graduate' && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <GraduationCap size={15} className="text-amber-700" />
                  Konfirmasi Kelulusan Siswa:
                </p>
                <p className="text-[11px] leading-relaxed text-amber-800">
                  Seluruh {activeStudentCount} siswa aktif di rombel ini akan diubah statusnya menjadi <b>Selesai / Lulus (Arsip Alumni)</b>. Data nilai buku rapor dan riwayat portofolio mereka tetap tersimpan abadi untuk keperluan legalisir nilai di kemudian hari.
                </p>
              </div>
            )}

            {/* Footer Aksi */}
            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <Button type="button" variant="secondary" onClick={handleReset} disabled={submitting}>
                Batal
              </Button>
              <Button
                type="submit"
                disabled={submitting || !sourceClassId || activeStudentCount === 0 || (action === 'promote' && !targetClassId)}
                className={action === 'graduate' ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-blue-600 hover:bg-blue-700'}
              >
                {submitting ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Memproses...</span>
                  </>
                ) : action === 'graduate' ? (
                  `Luluskan ${activeStudentCount} Siswa`
                ) : (
                  `Naikkan ${activeStudentCount} Siswa`
                )}
              </Button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
