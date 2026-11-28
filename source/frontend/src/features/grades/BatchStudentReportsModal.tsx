import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, Loader2, Printer, X } from 'lucide-react'
import { Button } from '@/components/ui'
import { gradeApi, type ReportCardTemplateConfig } from './api'
import { DEFAULT_REPORT_CARD_CONFIG } from './ReportCardConfigModal'

interface BatchStudentReportsModalProps {
  isOpen: boolean
  onClose: () => void
  classroomId: number
  classroomName: string
  studentList: Array<{ student: { id: number; name: string; username: string } }>
  templateConfig?: ReportCardTemplateConfig
}

type StudentReportItem = {
  student: {
    id: number
    name: string
    username: string
    nis?: string
    nisn?: string
    class_group_name: string
    homeroom_teacher: string
  }
  items: Array<{
    id: number
    title: string
    subject?: { id: number; name: string; code: string }
    teacher?: { id: number; name: string }
    passing_grade: number
    published: boolean
    final_grade?: {
      final_score: number | null
      letter_grade: string | null
      result_status: string
      assignment_average: number | null
      quiz_average: number | null
    } | null
  }>
}

export default function BatchStudentReportsModal({
  isOpen,
  onClose,
  classroomId,
  classroomName,
  studentList,
  templateConfig: propConfig,
}: BatchStudentReportsModalProps) {
  const [config, setConfig] = useState<ReportCardTemplateConfig>(
    propConfig || DEFAULT_REPORT_CARD_CONFIG
  )
  const [reports, setReports] = useState<StudentReportItem[]>([])
  const [loading, setLoading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isOpen) return

    if (!propConfig) {
      gradeApi.template
        .get()
        .then((res) => {
          if (res.data) setConfig((prev) => ({ ...prev, ...res.data }))
        })
        .catch(() => {})
    }

    if (!studentList.length) {
      setReports([])
      return
    }

    let isMounted = true
    setLoading(true)
    setProgress(0)
    setError('')
    setReports([])

    async function loadAll() {
      const results: StudentReportItem[] = []
      for (let i = 0; i < studentList.length; i++) {
        if (!isMounted) break
        const st = studentList[i]
        try {
          const res = await gradeApi.admin.studentReportCard(st.student.id)
          results.push(res.data)
        } catch (e) {
          console.warn(`Gagal memuat rapor siswa ${st.student.name}`, e)
        }
        if (isMounted) setProgress(i + 1)
      }
      if (isMounted) {
        setReports(results)
        setLoading(false)
      }
    }

    loadAll()

    return () => {
      isMounted = false
    }
  }, [isOpen, classroomId, studentList.length])

  if (!isOpen) return null

  function handlePrint() {
    window.print()
  }

  const currentDateStr =
    config.report_date ||
    new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    })

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex justify-center items-start">
      <div className="w-full max-w-4xl bg-white shadow-2xl border border-slate-200 min-h-screen sm:min-h-0 sm:my-6 sm:rounded-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Floating Toolbar (Hidden during print) */}
        <div className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 backdrop-blur px-6 py-4 print:hidden">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Cetak Rapor Kolektif: {classroomName}
            </h3>
            <p className="text-xs text-slate-500">
              {loading
                ? `Memuat data rapor (${progress} dari ${studentList.length} siswa)...`
                : `${reports.length} rapor siswa siap dicetak dalam 1 dokumen terpadu.`}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              disabled={loading || reports.length === 0}
              onClick={handlePrint}
              className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold"
            >
              <Printer size={15} /> Cetak Semua ({reports.length} Rapor)
            </Button>
            <Button size="sm" variant="ghost" onClick={onClose} className="rounded-xl">
              <X size={16} />
            </Button>
          </div>
        </div>

        {/* Loading Progress Bar */}
        {loading && (
          <div className="p-6 text-center space-y-3 print:hidden">
            <Loader2 size={32} className="animate-spin text-blue-600 mx-auto" />
            <p className="text-xs font-semibold text-slate-700">
              Menyiapkan data rapor siswa ({progress} / {studentList.length})...
            </p>
            <div className="mx-auto max-w-xs h-2 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-300"
                style={{
                  width: `${studentList.length ? (progress / studentList.length) * 100 : 0}%`,
                }}
              />
            </div>
          </div>
        )}

        {/* Continuous Multi-Page Printable Sheets */}
        <div className="divide-y divide-slate-200 print:divide-y-0">
          {reports.map((rep, idx) => {
            const averageScore = rep.items.length
              ? rep.items.reduce((acc, curr) => acc + (curr.final_grade?.final_score ?? 0), 0) /
                rep.items.length
              : 0

            return (
              <div
                key={rep.student.id}
                className="p-8 sm:p-12 text-slate-900 print:p-8 print:text-black font-sans page-break-sheet"
                style={{ breakAfter: 'page', pageBreakAfter: 'always' }}
              >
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
                      {config.school_name || 'SMK PRATAMA KREATIF MANDIRI'}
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

                <div className="mt-5 text-center">
                  <h2 className="text-sm sm:text-base font-bold uppercase tracking-wide border-b-2 border-slate-900 inline-block pb-0.5">
                    {config.report_title || 'LAPORAN HASIL EVALUASI BELAJAR SISWA (RAPOR AKADEMIK)'}
                  </h2>
                  <p className="text-[11px] text-slate-500 mt-1">
                    {config.curriculum_name || 'Kurikulum Merdeka'} • Halaman {idx + 1} dari {reports.length}
                  </p>
                </div>

                {/* Identitas Siswa */}
                <div className="mt-4 grid grid-cols-2 gap-y-1.5 text-xs border border-slate-200 rounded-xl p-3 bg-slate-50/50 print:border-slate-400 print:bg-transparent">
                  <div>
                    <span className="text-slate-500 font-medium">Nama Peserta Didik:</span>
                    <b className="ml-2 text-slate-900">{rep.student.name}</b>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium">Rombongan Belajar:</span>
                    <b className="ml-2 text-slate-900">
                      {rep.student.class_group_name || classroomName}
                    </b>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium">Nomor Induk Siswa (NIS):</span>
                    <b className="ml-2 text-slate-900">
                      {rep.student.nis || rep.student.username}
                    </b>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium">Wali Kelas:</span>
                    <b className="ml-2 text-slate-900">
                      {rep.student.homeroom_teacher || '—'}
                    </b>
                  </div>
                </div>

                {/* Tabel Capaian Nilai */}
                <div className="mt-5">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2">
                    A. Capaian Kompetensi &amp; Hasil Belajar
                  </h3>
                  <table className="w-full border-collapse border border-slate-300 text-left text-xs">
                    <thead>
                      <tr className="bg-slate-100 print:bg-slate-200 text-slate-800">
                        <th className="border border-slate-300 px-2.5 py-1.5 text-center w-8">No</th>
                        <th className="border border-slate-300 px-3 py-1.5">Mata Pelajaran</th>
                        <th className="border border-slate-300 px-2.5 py-1.5 text-center w-24">Guru Pengampu</th>
                        {config.show_kkm && (
                          <th className="border border-slate-300 px-2 py-1.5 text-center w-12">KKM</th>
                        )}
                        <th className="border border-slate-300 px-2 py-1.5 text-center w-16">Nilai Akhir</th>
                        {config.show_predicate && (
                          <th className="border border-slate-300 px-2 py-1.5 text-center w-14">Predikat</th>
                        )}
                        {config.show_competency && (
                          <th className="border border-slate-300 px-3 py-1.5">Capaian Kompetensi</th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {rep.items.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="border border-slate-300 px-3 py-4 text-center text-slate-400"
                          >
                            Belum ada mata pelajaran yang terbit untuk semester ini.
                          </td>
                        </tr>
                      ) : (
                        rep.items.map((item, i) => (
                          <tr key={item.id} className="hover:bg-slate-50/50">
                            <td className="border border-slate-300 px-2.5 py-1.5 text-center">{i + 1}</td>
                            <td className="border border-slate-300 px-3 py-1.5 font-medium">
                              {item.subject?.name || item.title}
                            </td>
                            <td className="border border-slate-300 px-2.5 py-1.5 text-center text-slate-600 text-[11px]">
                              {item.teacher?.name || '—'}
                            </td>
                            {config.show_kkm && (
                              <td className="border border-slate-300 px-2 py-1.5 text-center font-mono">
                                {item.passing_grade}
                              </td>
                            )}
                            <td className="border border-slate-300 px-2 py-1.5 text-center font-bold font-mono">
                              {item.final_grade?.final_score != null
                                ? item.final_grade.final_score.toFixed(1)
                                : '—'}
                            </td>
                            {config.show_predicate && (
                              <td className="border border-slate-300 px-2 py-1.5 text-center font-bold">
                                {item.final_grade?.letter_grade || '—'}
                              </td>
                            )}
                            {config.show_competency && (
                              <td className="border border-slate-300 px-3 py-1.5 text-[11px] text-slate-600 leading-snug">
                                {item.final_grade?.result_status === 'passed'
                                  ? 'Menunjukkan penguasaan materi yang sangat baik dalam seluruh kompetensi dasar pembelajaran.'
                                  : 'Perlu bimbingan dan pendampingan intensif pada materi penguatan kompetensi dasar.'}
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="bg-slate-50 font-bold">
                        <td
                          colSpan={config.show_kkm ? 4 : 3}
                          className="border border-slate-300 px-3 py-1.5 text-right"
                        >
                          Rata-rata Nilai:
                        </td>
                        <td className="border border-slate-300 px-2 py-1.5 text-center font-mono font-bold text-blue-700 print:text-black">
                          {averageScore.toFixed(1)}
                        </td>
                        <td
                          colSpan={config.show_competency ? 2 : 1}
                          className="border border-slate-300 px-3 py-1.5 text-[11px] text-slate-500 font-normal"
                        >
                          {averageScore >= config.passing_grade_standard
                            ? 'Lulus Kriteria Ketuntasan Minimal'
                            : 'Di Bawah Standar Kelulusan'}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                {/* Tanda Tangan */}
                <div className="mt-8 grid grid-cols-3 gap-4 text-center text-xs">
                  <div>
                    <p className="text-slate-500">Mengetahui,</p>
                    <p className="font-semibold text-slate-800">Orang Tua / Wali Murid</p>
                    <div className="h-16" />
                    <p className="border-b border-slate-400 inline-block px-8 font-medium">
                      ( ..................................... )
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">
                      {config.report_city || 'Jakarta'}, {currentDateStr}
                    </p>
                    <p className="font-semibold text-slate-800">Wali Kelas</p>
                    <div className="h-16" />
                    <p className="font-bold border-b border-slate-900 inline-block px-4">
                      {rep.student.homeroom_teacher || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Mengesahkan,</p>
                    <p className="font-semibold text-slate-800">Kepala Sekolah</p>
                    <div className="h-16" />
                    <p className="font-bold border-b border-slate-900 inline-block px-4">
                      {config.principal_name || 'Dr. H. Ahmad Pratama, M.Pd.'}
                    </p>
                    {config.principal_nip && (
                      <p className="text-[10px] text-slate-500 mt-0.5">
                        NIP: {config.principal_nip}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
