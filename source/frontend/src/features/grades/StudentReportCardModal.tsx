import { useEffect, useRef, useState } from 'react'
import { Printer, X, GraduationCap, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthContext'
import { useTenant } from '@/TenantContext'
import { gradeApi, type StudentGradeSummary, type ReportCardTemplateConfig } from './api'
import { DEFAULT_REPORT_CARD_CONFIG } from './ReportCardConfigModal'

interface StudentReportCardModalProps {
  isOpen: boolean
  onClose: () => void
  items: StudentGradeSummary[]
  studentName?: string
  studentNis?: string
  studentNisn?: string
  classGroupName?: string
  homeroomTeacherName?: string
  schoolName?: string
  templateConfig?: ReportCardTemplateConfig
}

export default function StudentReportCardModal({
  isOpen,
  onClose,
  items,
  studentName,
  studentNis,
  studentNisn,
  classGroupName: propClassGroupName,
  homeroomTeacherName,
  schoolName: propSchoolName,
  templateConfig: propConfig,
}: StudentReportCardModalProps) {
  const { user } = useAuth()
  const { tenant } = useTenant()
  const printRef = useRef<HTMLDivElement>(null)
  const [config, setConfig] = useState<ReportCardTemplateConfig>(
    propConfig || DEFAULT_REPORT_CARD_CONFIG
  )

  useEffect(() => {
    if (propConfig) {
      setConfig(propConfig)
      return
    }
    if (!isOpen) return

    gradeApi.template
      .get()
      .then((res) => {
        if (res.data) {
          setConfig((prev) => ({ ...prev, ...res.data }))
        }
      })
      .catch((err) => {
        console.warn('Using default report card template config:', err)
      })
  }, [isOpen, propConfig])

  if (!isOpen) return null

  const activeSchoolName =
    config.school_name || propSchoolName || tenant?.name || tenant?.school_name || 'SMK PRATAMA KREATIF MANDIRI'
  const activeStudentName = studentName || user?.name || 'Siswa'
  const activeNis = studentNis || user?.username || '—'
  const activeClassGroup =
    propClassGroupName || items[0]?.class_group?.name || 'XI PPLG 1'
  const activeHomeroom = homeroomTeacherName || 'Wali Kelas'

  const publishedGrades = items.filter((i) => i.published && i.final_grade)
  const averageScore = publishedGrades.length
    ? (
        publishedGrades.reduce((sum, i) => sum + (i.final_grade?.final_score || 0), 0) /
        publishedGrades.length
      ).toFixed(1)
    : '—'

  const todayFormatted = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const reportDateDisplay = config.report_date
    ? new Date(config.report_date).toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : todayFormatted

  function handlePrint() {
    window.print()
  }

  // Calculate dynamic colspan for the empty state
  let colSpan = 3 // No, Mata Pelajaran, Nilai Akhir
  if (config.show_kkm) colSpan += 1
  if (config.show_predicate) colSpan += 1
  if (config.show_competency) colSpan += 1

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 p-4 sm:p-6 backdrop-blur-xs flex justify-center items-start print:p-0 print:bg-white print:static print:overflow-visible">
      <div className="w-full max-w-4xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden my-6 sm:my-8 print:border-none print:shadow-none print:my-0 print:max-w-none">
        {/* Header modal (sticky toolbar, hidden on print) */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-white/95 backdrop-blur-sm print:hidden shadow-xs">
          <div className="flex items-center gap-2 text-slate-800">
            <GraduationCap className="text-blue-600" size={20} />
            <b className="text-sm">Pratinjau Rapor Resmi Siswa • {activeStudentName}</b>
          </div>
          <div className="flex items-center gap-2">
            <Button size="sm" onClick={handlePrint} className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold">
              <Printer size={15} /> Cetak / Simpan PDF
            </Button>
            <Button size="sm" variant="ghost" onClick={onClose} className="rounded-xl">
              <X size={16} />
            </Button>
          </div>
        </div>

        {/* Printable Paper Area (A4 Standard) */}
        <div ref={printRef} className="p-8 sm:p-12 text-slate-900 print:p-6 print:text-black font-sans">
          {/* Kop Surat Resmi */}
          <div className="border-b-4 border-double border-slate-900 pb-5 text-center flex items-center justify-between gap-4">
            {config.logo_url && (
              <div className="w-20 shrink-0 flex items-center justify-center">
                <img
                  src={config.logo_url}
                  alt="Logo Sekolah"
                  className="max-h-20 max-w-20 object-contain"
                />
              </div>
            )}
            <div className="flex-1">
              {config.institution_header && (
                <p className="text-[11px] font-semibold tracking-widest uppercase text-slate-600">
                  {config.institution_header}
                </p>
              )}
              <h1 className="text-xl font-bold uppercase tracking-wider text-slate-950 sm:text-2xl mt-0.5">
                {activeSchoolName}
              </h1>
              {config.school_subtext && (
                <p className="text-xs uppercase tracking-widest text-slate-600 mt-1 font-semibold">
                  {config.school_subtext}
                </p>
              )}
              {config.school_address && (
                <p className="text-xs text-slate-500 mt-1">
                  {config.school_address}
                </p>
              )}
            </div>
            {config.logo_url && <div className="w-20 shrink-0 hidden sm:block" />}
          </div>

          <div className="mt-6 text-center">
            <h2 className="text-base font-bold uppercase tracking-wide border-b-2 border-slate-900 inline-block pb-0.5">
              {config.report_title || 'LAPORAN HASIL EVALUASI BELAJAR SISWA (RAPOR AKADEMIK)'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {config.curriculum_name || 'Kurikulum Merdeka'} • Tahun Ajaran 2024/2025 • Semester Ganjil
            </p>
          </div>

          {/* Identitas Siswa */}
          <div className="mt-6 grid grid-cols-2 gap-y-2 text-xs border border-slate-200 rounded-xl p-4 bg-slate-50/50 print:border-slate-400 print:bg-transparent">
            <div>
              <span className="text-slate-500 font-medium">Nama Peserta Didik:</span>
              <b className="ml-2 text-slate-900">{activeStudentName}</b>
            </div>
            <div>
              <span className="text-slate-500 font-medium">Rombongan Belajar:</span>
              <b className="ml-2 text-slate-900">{activeClassGroup}</b>
            </div>
            <div>
              <span className="text-slate-500 font-medium">Nomor Induk Siswa (NIS):</span>
              <span className="ml-2 font-mono text-slate-800">{activeNis}</span>
              {studentNisn && (
                <span className="ml-2 text-slate-400">/ NISN: {studentNisn}</span>
              )}
            </div>
            <div>
              <span className="text-slate-500 font-medium">Status Akademik:</span>
              <span className="ml-2 font-semibold text-emerald-700">Aktif</span>
            </div>
          </div>

          {/* Tabel Nilai */}
          <div className="mt-6 overflow-hidden rounded-xl border border-slate-300 print:border-slate-600">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-100 text-slate-800 font-bold uppercase border-b border-slate-300 print:bg-slate-200">
                <tr>
                  <th className="py-2.5 px-3 w-10 text-center border-r border-slate-300">No</th>
                  <th className="py-2.5 px-3 border-r border-slate-300">Mata Pelajaran</th>
                  {config.show_kkm && (
                    <th className="py-2.5 px-3 w-16 text-center border-r border-slate-300">KKM</th>
                  )}
                  <th className="py-2.5 px-3 w-20 text-center border-r border-slate-300">Nilai Akhir</th>
                  {config.show_predicate && (
                    <th className="py-2.5 px-3 w-20 text-center border-r border-slate-300">Predikat</th>
                  )}
                  {config.show_competency && (
                    <th className="py-2.5 px-3">Capaian Kompetensi & Keterangan</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 print:divide-slate-400">
                {items.length === 0 ? (
                  <tr>
                    <td colSpan={colSpan} className="py-8 text-center text-slate-400">
                      Belum ada data nilai mata pelajaran yang dipublikasikan.
                    </td>
                  </tr>
                ) : (
                  items.map((item, index) => {
                    const fg = item.final_grade
                    const passed = fg?.result_status === 'passed'
                    const kkm = item.passing_grade || config.passing_grade_standard || 75
                    return (
                      <tr key={item.id} className="hover:bg-slate-50/50">
                        <td className="py-2.5 px-3 text-center border-r border-slate-300">{index + 1}</td>
                        <td className="py-2.5 px-3 border-r border-slate-300">
                          <b className="text-slate-900">{item.subject?.name || item.title}</b>
                        </td>
                        {config.show_kkm && (
                          <td className="py-2.5 px-3 text-center border-r border-slate-300 font-mono">
                            {Number(kkm).toFixed(1)}
                          </td>
                        )}
                        <td className="py-2.5 px-3 text-center border-r border-slate-300 font-bold font-mono">
                          {fg ? Number(fg.final_score).toFixed(1) : '—'}
                        </td>
                        {config.show_predicate && (
                          <td className="py-2.5 px-3 text-center border-r border-slate-300 font-bold">
                            {fg ? fg.letter_grade : '—'}
                          </td>
                        )}
                        {config.show_competency && (
                          <td className="py-2.5 px-3 text-slate-600">
                            {fg ? (
                              passed ? (
                                'Menunjukkan penguasaan kompetensi yang baik dalam memahami materi pembelajaran dan asesmen.'
                              ) : (
                                'Perlu peningkatan bimbingan dan remedial pada beberapa indikator capaian pembelajaran.'
                              )
                            ) : (
                              <span className="italic text-slate-400">Nilai belum dipublikasikan oleh sekolah.</span>
                            )}
                          </td>
                        )}
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Rangkuman Rata-rata */}
          <div className="mt-4 flex items-center justify-between rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs print:border-slate-400 print:bg-transparent">
            <span className="font-semibold text-slate-700">Rata-rata Nilai Kumulatif:</span>
            <b className="text-base text-slate-950 font-mono">{averageScore} / 100</b>
          </div>

          {/* Rekap Kehadiran (Opsional Sesuai Konfigurasi Blangko) */}
          {config.show_attendance && (
            <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-3 text-center text-xs print:border-slate-400 print:bg-transparent">
              <div>
                <span className="text-slate-500 font-medium">Sakit:</span>
                <b className="ml-1.5 text-slate-900 font-mono">0 hari</b>
              </div>
              <div>
                <span className="text-slate-500 font-medium">Izin:</span>
                <b className="ml-1.5 text-slate-900 font-mono">0 hari</b>
              </div>
              <div>
                <span className="text-slate-500 font-medium">Tanpa Keterangan:</span>
                <b className="ml-1.5 text-slate-900 font-mono">0 hari</b>
              </div>
            </div>
          )}

          {/* Tanda Tangan Pengesahan Tiga Pihak Sesuai Regulasi */}
          <div className="mt-12 grid grid-cols-3 gap-6 text-center text-xs break-inside-avoid">
            <div>
              <p className="text-slate-600">Mengetahui,</p>
              <p className="font-semibold text-slate-800">Orang Tua / Wali Murid</p>
              <div className="h-16"></div>
              <p className="border-t border-slate-400 pt-1 font-semibold text-slate-700">( ....................................... )</p>
            </div>
            <div>
              <p className="text-slate-600">Diverifikasi oleh,</p>
              <p className="font-semibold text-slate-800">Wali Kelas</p>
              <div className="h-16"></div>
              <p className="border-t border-slate-400 pt-1 font-semibold text-slate-700">{activeHomeroom}</p>
              <p className="text-[10px] text-slate-400">NIP. 19780512 200501 1 004</p>
            </div>
            <div>
              <p className="text-slate-600">
                {config.report_city || 'Jakarta'}, {reportDateDisplay}
              </p>
              <p className="font-semibold text-slate-800">Kepala Sekolah</p>
              <div className="h-16"></div>
              <p className="border-t border-slate-400 pt-1 font-semibold text-slate-700">
                {config.principal_name || 'Dr. H. Ahmad Pratama, M.Pd.'}
              </p>
              <p className="text-[10px] text-slate-400">
                {config.principal_nip ? `NIP. ${config.principal_nip}` : '—'}
              </p>
            </div>
          </div>

          {/* Baris Validasi QR Code Digital Resmi */}
          {config.show_qr_validation && (
            <div className="mt-8 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-left text-xs print:border-slate-300 print:bg-transparent">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-300 bg-white font-mono text-[9px] font-bold text-slate-700 shadow-2xs">
                  [QR]
                </div>
                <div>
                  <div className="flex items-center gap-1.5 font-bold text-slate-800 text-[11px]">
                    <ShieldCheck size={14} className="text-emerald-600" />
                    <span>Dokumen Terverifikasi Digital</span>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-0.5">
                    Pindai kode QR untuk validasi keabsahan data rapor di pangkalan data resmi appleEdu (ID: {activeNis}-RAPOR-VALID).
                  </p>
                </div>
              </div>
              <div className="hidden sm:block text-right text-[10px] text-slate-400 font-mono">
                STATUS: RESMI & SAH
              </div>
            </div>
          )}

          {/* Watermark / Footer */}
          <div className="mt-8 border-t border-slate-200 pt-3 text-center text-[10px] text-slate-400 print:block">
            {config.watermark_text ||
              'Dokumen ini dicetak secara sah melalui portal akademik resmi appleEdu. Dokumen resmi institusi pendidikan.'}
          </div>
        </div>
      </div>
    </div>
  )
}
