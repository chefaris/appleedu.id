import {
  Building2,
  FileText,
  Layout,
  Printer,
  RotateCcw,
  UserCheck,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui'
import type { ClassScheduleItem, ScheduleOptions } from './api'

export interface PrintSignatureConfig {
  city: string
  principalName: string
  principalNip: string
  homeroomName: string
  homeroomNip: string
}

interface Props {
  isOpen: boolean
  onClose: () => void
  schedules: ClassScheduleItem[]
  classGroupName: string
  schoolName?: string
  options: ScheduleOptions
  orientation: 'landscape' | 'portrait'
  setOrientation: (val: 'landscape' | 'portrait') => void
  printFormat: 'matrix' | 'daily'
  setPrintFormat: (val: 'matrix' | 'daily') => void
  includeSignatures: boolean
  setIncludeSignatures: (val: boolean) => void
  signatureConfig: PrintSignatureConfig
  setSignatureConfig: React.Dispatch<React.SetStateAction<PrintSignatureConfig>>
  defaultHomeroomTeacherName?: string
  defaultHomeroomTeacherNip?: string
}

export function SchedulePrintModal({
  isOpen,
  onClose,
  schedules,
  classGroupName,
  orientation,
  setOrientation,
  printFormat,
  setPrintFormat,
  includeSignatures,
  setIncludeSignatures,
  signatureConfig,
  setSignatureConfig,
  defaultHomeroomTeacherName,
  defaultHomeroomTeacherNip,
}: Props) {
  if (!isOpen) return null

  // Trigger Print with dynamic CSS @page size
  const handleExecutePrint = () => {
    // Save signature config to localStorage for future prints
    try {
      localStorage.setItem('appleedu_schedule_print_sig', JSON.stringify(signatureConfig))
    } catch {
      // ignore
    }

    // Inject dynamic @page orientation style into document head
    let styleTag = document.getElementById('schedule-dynamic-page-style')
    if (!styleTag) {
      styleTag = document.createElement('style')
      styleTag.id = 'schedule-dynamic-page-style'
      document.head.appendChild(styleTag)
    }

    styleTag.innerHTML = `
      @page {
        size: ${orientation} !important;
        margin: ${orientation === 'landscape' ? '8mm' : '10mm'} !important;
      }
      @media print {
        body {
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
      }
    `

    // Close preview modal first so background is ready for native browser print
    onClose()

    // Short timeout to let modal dismiss before browser print dialog activates
    setTimeout(() => {
      window.print()
    }, 200)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in-50 zoom-in-95 flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-gradient-to-r from-blue-50 to-white">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-blue-600 text-white shadow-sm">
              <Printer size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Pengaturan Cetak Jadwal Pelajaran
              </h3>
              <p className="text-xs text-slate-500">
                Sesuaikan orientasi kertas, format dokumen, serta nama pejabat penandatangan.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700"
          >
            <X size={18} />
          </button>
        </div>

        {/* Content & Settings */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Orientation Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-2">
              Pilih Orientasi Kertas (Paper Orientation)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Landscape Option */}
              <div
                onClick={() => setOrientation('landscape')}
                className={`relative flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition ${
                  orientation === 'landscape'
                    ? 'border-blue-600 bg-blue-50/40 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div
                  className={`mt-0.5 grid h-9 w-12 place-items-center rounded-lg border-2 font-bold text-[10px] ${
                    orientation === 'landscape'
                      ? 'border-blue-600 bg-blue-100/60 text-blue-700'
                      : 'border-slate-300 text-slate-500'
                  }`}
                >
                  <Layout size={16} />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-slate-900">Landscape (Mendatar)</span>
                    <span className="rounded bg-emerald-100 px-1.5 py-0.2 text-[9px] font-bold text-emerald-800">
                      Direkomendasikan
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-snug">
                    Tabel matriks Senin s/d Sabtu pas 100% dalam 1 lembar A4 mendatar tanpa ada kolom yang terpotong.
                  </p>
                </div>
              </div>

              {/* Portrait Option */}
              <div
                onClick={() => setOrientation('portrait')}
                className={`relative flex items-start gap-3 p-4 rounded-xl border-2 cursor-pointer transition ${
                  orientation === 'portrait'
                    ? 'border-blue-600 bg-blue-50/40 shadow-xs'
                    : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div
                  className={`mt-0.5 grid h-12 w-9 place-items-center rounded-lg border-2 font-bold text-[10px] ${
                    orientation === 'portrait'
                      ? 'border-blue-600 bg-blue-100/60 text-blue-700'
                      : 'border-slate-300 text-slate-500'
                  }`}
                >
                  <FileText size={16} />
                </div>
                <div className="min-w-0">
                  <span className="text-sm font-bold text-slate-900">Portrait (Tegak)</span>
                  <p className="text-xs text-slate-500 mt-1 leading-snug">
                    Cocok untuk format cetak daftar urut per hari atau dokumen berkas vertikal.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Format Selector */}
          <div>
            <label className="block text-xs font-bold text-slate-800 mb-2">
              Format Tampilan Dokumen
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label
                className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition ${
                  printFormat === 'matrix'
                    ? 'border-blue-600 bg-blue-50/20'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="printFormat"
                  checked={printFormat === 'matrix'}
                  onChange={() => setPrintFormat('matrix')}
                  className="text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <span className="block text-xs font-bold text-slate-900">
                    Tabel Matriks Mingguan (Senin–Sabtu)
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    Format kisi jadwal resmi sekolah standar Kemendikbud.
                  </span>
                </div>
              </label>

              <label
                className={`flex items-center gap-2.5 p-3 rounded-xl border cursor-pointer transition ${
                  printFormat === 'daily'
                    ? 'border-blue-600 bg-blue-50/20'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="printFormat"
                  checked={printFormat === 'daily'}
                  onChange={() => setPrintFormat('daily')}
                  className="text-blue-600 focus:ring-blue-500"
                />
                <div>
                  <span className="block text-xs font-bold text-slate-900">
                    Daftar Terstruktur Per Hari
                  </span>
                  <span className="block text-[11px] text-slate-500">
                    Rincian jam pelajaran dipecah per hari secara vertikal.
                  </span>
                </div>
              </label>
            </div>
          </div>

          {/* Legalitas & Tanda Tangan */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <UserCheck size={18} className="text-slate-600 shrink-0" />
                <div>
                  <p className="text-xs font-bold text-slate-900">
                    Sertakan Kolom Pengesahan Tanda Tangan
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Menambahkan kolom tanda tangan resmi Kepala Sekolah dan Wali Kelas di bagian bawah.
                  </p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={includeSignatures}
                onChange={(e) => setIncludeSignatures(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
            </div>

            {/* Editable Signature Fields (Aktif saat includeSignatures = true) */}
            {includeSignatures && (
              <div className="pt-3 border-t border-slate-200 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-slate-800">
                    Atur Nama & NIP Penandatangan:
                  </span>
                  {defaultHomeroomTeacherName && (
                    <button
                      type="button"
                      onClick={() => {
                        setSignatureConfig((prev) => ({
                          ...prev,
                          homeroomName: defaultHomeroomTeacherName,
                          homeroomNip: defaultHomeroomTeacherNip || prev.homeroomNip,
                        }))
                      }}
                      className="inline-flex items-center gap-1 text-[10px] font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                      title="Gunakan nama Wali Kelas yang ditugaskan di Master Akademik untuk rombel ini"
                    >
                      <RotateCcw size={11} />
                      Ambil dari Master Rombel ({defaultHomeroomTeacherName})
                    </button>
                  )}
                </div>

                {/* Kota Dokumen */}
                <div>
                  <label className="block text-[10px] font-semibold text-slate-600 mb-0.5">
                    Kota / Kabupaten Penandatanganan
                  </label>
                  <input
                    type="text"
                    value={signatureConfig.city}
                    onChange={(e) => setSignatureConfig((prev) => ({ ...prev, city: e.target.value }))}
                    placeholder="Contoh: Bandung, Jakarta, dsb"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:outline-hidden"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Kepala Sekolah */}
                  <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                    <span className="block text-[11px] font-bold text-slate-900 border-b border-slate-100 pb-1">
                      Kepala Sekolah
                    </span>
                    <div>
                      <span className="block text-[10px] text-slate-500 mb-0.5">Nama Lengkap & Gelar</span>
                      <input
                        type="text"
                        value={signatureConfig.principalName}
                        onChange={(e) =>
                          setSignatureConfig((prev) => ({ ...prev, principalName: e.target.value }))
                        }
                        placeholder="Contoh: Drs. H. Ahmad Fauzi, M.Pd."
                        className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 focus:border-blue-500 focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500 mb-0.5">NIP / NUPTK</span>
                      <input
                        type="text"
                        value={signatureConfig.principalNip}
                        onChange={(e) =>
                          setSignatureConfig((prev) => ({ ...prev, principalNip: e.target.value }))
                        }
                        placeholder="Contoh: NIP. 19740512 199903 1 002"
                        className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 focus:border-blue-500 focus:outline-hidden font-mono"
                      />
                    </div>
                  </div>

                  {/* Wali Kelas / Waka Kurikulum */}
                  <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                    <span className="block text-[11px] font-bold text-slate-900 border-b border-slate-100 pb-1">
                      Wali Kelas / Waka Kurikulum
                    </span>
                    <div>
                      <span className="block text-[10px] text-slate-500 mb-0.5">Nama Wali Kelas</span>
                      <input
                        type="text"
                        value={signatureConfig.homeroomName}
                        onChange={(e) =>
                          setSignatureConfig((prev) => ({ ...prev, homeroomName: e.target.value }))
                        }
                        placeholder="Contoh: Rian Hidayat, S.Kom., M.T."
                        className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 focus:border-blue-500 focus:outline-hidden"
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] text-slate-500 mb-0.5">NIP / NUPTK</span>
                      <input
                        type="text"
                        value={signatureConfig.homeroomNip}
                        onChange={(e) =>
                          setSignatureConfig((prev) => ({ ...prev, homeroomNip: e.target.value }))
                        }
                        placeholder="Contoh: NIP. 19880924 201502 1 004"
                        className="w-full rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 focus:border-blue-500 focus:outline-hidden font-mono"
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Summary Preview Box */}
          <div className="rounded-xl border border-blue-200/80 bg-blue-50/40 p-4 space-y-1 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Dokumen untuk:</span>
              <span className="font-bold text-slate-900">{classGroupName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Orientasi Terpilih:</span>
              <span className="font-bold text-blue-800">
                {orientation === 'landscape' ? 'Landscape (Mendatar - Aman Anti Terpotong)' : 'Portrait (Tegak)'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Kepala Sekolah:</span>
              <span className="font-medium text-slate-800">{signatureConfig.principalName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-600">Wali Kelas:</span>
              <span className="font-medium text-slate-800">{signatureConfig.homeroomName}</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-6 py-4">
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>

          <Button
            onClick={handleExecutePrint}
            className="bg-blue-600 hover:bg-blue-700 text-white gap-2 text-xs shadow-xs"
          >
            <Printer size={15} />
            Cetak Jadwal ({orientation === 'landscape' ? 'Landscape' : 'Portrait'})
          </Button>
        </div>
      </div>
    </div>
  )
}
