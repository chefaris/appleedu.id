import { useRef, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  UploadCloud,
  X,
} from 'lucide-react'
import { Badge, Button } from '@/components/ui'
import { scheduleApi, type ScheduleOptions } from './api'
import { downloadScheduleTemplateExcel } from './scheduleExport'

export interface ParsedScheduleRow {
  rowNumber: number
  class_group_name: string
  day_of_week: string
  subject_name: string
  teacher_name: string
  start_time: string
  end_time: string
  room?: string
  notes?: string
  isValid: boolean
  validationMessage?: string
}

interface Props {
  isOpen: boolean
  onClose: () => void
  options: ScheduleOptions
  onImported: () => void
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'object') {
    if ('text' in (value as Record<string, unknown>)) return String((value as Record<string, unknown>).text ?? '').trim()
    if ('result' in (value as Record<string, unknown>)) return String((value as Record<string, unknown>).result ?? '').trim()
  }
  return String(value).trim()
}

export function ScheduleImportModal({ isOpen, onClose, options, onImported }: Props) {
  const [file, setFile] = useState<File | null>(null)
  const [parsing, setParsing] = useState(false)
  const [parseError, setParseError] = useState<string | null>(null)
  const [parsedRows, setParsedRows] = useState<ParsedScheduleRow[]>([])

  const [downloadingTemplate, setDownloadingTemplate] = useState(false)
  const [importing, setImporting] = useState(false)
  const [importResult, setImportResult] = useState<{ imported: number; skipped: number } | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)

  if (!isOpen) return null

  const handleDownloadTemplate = async () => {
    setDownloadingTemplate(true)
    try {
      await downloadScheduleTemplateExcel(options)
    } catch (err) {
      console.error('Failed to download template:', err)
    } finally {
      setDownloadingTemplate(false)
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = e.target.files?.[0]
    if (!selectedFile) return

    setFile(selectedFile)
    setParsing(true)
    setParseError(null)
    setParsedRows([])
    setImportResult(null)

    try {
      const { Workbook } = await import('exceljs')
      const wb = new Workbook()
      const arrayBuffer = await selectedFile.arrayBuffer()
      await wb.xlsx.load(arrayBuffer)

      const ws = wb.worksheets[0]
      if (!ws) {
        throw new Error('File Excel tidak memiliki lembar kerja (worksheet).')
      }

      const rows: ParsedScheduleRow[] = []

      // Iterate through rows (skip header row 1)
      ws.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return

        const classGroup = cellText(row.getCell(2).value)
        const day = cellText(row.getCell(3).value)
        const subject = cellText(row.getCell(4).value)
        const teacher = cellText(row.getCell(5).value)
        const start = cellText(row.getCell(6).value)
        const end = cellText(row.getCell(7).value)
        const room = cellText(row.getCell(8).value)
        const notes = cellText(row.getCell(9).value)

        // Ignore completely empty rows
        if (!classGroup && !day && !subject) return

        let isValid = true
        let validationMsg = ''

        if (!classGroup || !day || !subject || !teacher || !start || !end) {
          isValid = false
          validationMsg = 'Kolom wajib (Rombel, Hari, Mapel, Guru, Jam) belum lengkap.'
        }

        rows.push({
          rowNumber,
          class_group_name: classGroup,
          day_of_week: day,
          subject_name: subject,
          teacher_name: teacher,
          start_time: start,
          end_time: end,
          room: room || undefined,
          notes: notes || undefined,
          isValid,
          validationMessage: validationMsg,
        })
      })

      if (rows.length === 0) {
        throw new Error('Tidak ada data jadwal yang terdeteksi di dalam file Excel.')
      }

      setParsedRows(rows)
    } catch (err: any) {
      console.error('Failed to parse schedule Excel:', err)
      setParseError(err?.message || 'Gagal membaca file Excel. Pastikan format file sesuai template.')
    } finally {
      setParsing(false)
    }
  }

  const handleImport = async () => {
    const validRows = parsedRows.filter((r) => r.isValid)
    if (validRows.length === 0) {
      setParseError('Tidak ada baris data valid yang dapat diimpor.')
      return
    }

    setImporting(true)
    setParseError(null)

    try {
      const payload = validRows.map((r) => ({
        class_group_name: r.class_group_name,
        day_of_week: r.day_of_week,
        subject_name: r.subject_name,
        teacher_name: r.teacher_name,
        start_time: r.start_time,
        end_time: r.end_time,
        room: r.room,
        notes: r.notes,
      }))

      const res = await scheduleApi.bulkImport(payload)
      const data = (res as any).data || res

      setImportResult({
        imported: data.imported_count ?? validRows.length,
        skipped: data.skipped_count ?? 0,
      })

      setTimeout(() => {
        onImported()
        onClose()
      }, 1500)
    } catch (err: any) {
      console.error('Import schedules failed:', err)
      setParseError(err?.message || 'Gagal mengimpor jadwal ke server.')
    } finally {
      setImporting(false)
    }
  }

  const validCount = parsedRows.filter((r) => r.isValid).length

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in-50 zoom-in-95 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-gradient-to-r from-blue-50 to-white">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-blue-600 text-white shadow-sm">
              <FileSpreadsheet size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Impor Jadwal Pelajaran (Excel)
              </h3>
              <p className="text-xs text-slate-500">
                Unggah spreadsheet jadwal satu semester sekaligus secara instan.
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

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {/* Download Template Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-4">
            <div>
              <h4 className="text-xs font-bold text-blue-900">
                Gunakan Template Resmi appleEdu
              </h4>
              <p className="text-[11px] text-blue-700 mt-0.5">
                Template telah dilengkapi dropdown nama rombel, mata pelajaran, dan guru pengampu sekolah Anda.
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={handleDownloadTemplate}
              disabled={downloadingTemplate}
              className="gap-1.5 text-xs text-blue-800 bg-white border-blue-200 hover:bg-blue-50 shrink-0"
            >
              <Download size={13} />
              {downloadingTemplate ? 'Menyiapkan...' : 'Unduh Template Excel'}
            </Button>
          </div>

          {/* Upload Dropzone */}
          <div
            onClick={() => fileInputRef.current?.click()}
            className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-6 text-center hover:border-blue-400 hover:bg-blue-50/20 cursor-pointer transition"
          >
            <UploadCloud size={28} className="text-blue-600 mb-2" />
            <p className="text-xs font-bold text-slate-800">
              {file ? file.name : 'Pilih file Excel jadwal pelajaran (.xlsx / .csv)'}
            </p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Klik di sini untuk menjelajahi file dari perangkat Anda
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls,.csv"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {parseError && (
            <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <AlertCircle size={15} className="shrink-0" />
              <span>{parseError}</span>
            </div>
          )}

          {importResult && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
              <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
              <span>
                Berhasil mengimpor {importResult.imported} jadwal pelajaran ke sistem!
              </span>
            </div>
          )}

          {/* Parsed Rows Preview */}
          {parsing ? (
            <div className="py-6 text-center text-xs text-slate-500">
              <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600 mb-2" />
              Menganalisis baris data spreadsheet...
            </div>
          ) : parsedRows.length > 0 ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">
                  Pratinjau Data ({validCount} dari {parsedRows.length} baris valid)
                </span>
                <span className="text-[11px] text-slate-500">
                  {parsedRows.length - validCount > 0 && `${parsedRows.length - validCount} baris tidak valid`}
                </span>
              </div>

              <div className="max-h-52 overflow-y-auto border border-slate-200 rounded-xl overflow-hidden">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-semibold sticky top-0">
                    <tr>
                      <th className="py-2 px-2.5">Baris</th>
                      <th className="py-2 px-2.5">Rombel</th>
                      <th className="py-2 px-2.5">Hari</th>
                      <th className="py-2 px-2.5">Mata Pelajaran</th>
                      <th className="py-2 px-2.5">Guru</th>
                      <th className="py-2 px-2.5">Jam</th>
                      <th className="py-2 px-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {parsedRows.map((r) => (
                      <tr key={r.rowNumber} className={r.isValid ? 'hover:bg-slate-50' : 'bg-red-50/30'}>
                        <td className="py-2 px-2.5 font-mono text-slate-400">#{r.rowNumber}</td>
                        <td className="py-2 px-2.5 font-semibold text-slate-800">{r.class_group_name}</td>
                        <td className="py-2 px-2.5">{r.day_of_week}</td>
                        <td className="py-2 px-2.5 max-w-[120px] truncate" title={r.subject_name}>
                          {r.subject_name}
                        </td>
                        <td className="py-2 px-2.5 max-w-[110px] truncate text-slate-600" title={r.teacher_name}>
                          {r.teacher_name}
                        </td>
                        <td className="py-2 px-2.5 font-mono text-[11px]">
                          {r.start_time} - {r.end_time}
                        </td>
                        <td className="py-2 px-2.5 text-right">
                          {r.isValid ? (
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-1.5 py-0.2 text-[10px] font-bold text-emerald-800">
                              Valid ✓
                            </span>
                          ) : (
                            <span
                              className="inline-flex items-center gap-1 rounded bg-red-100 px-1.5 py-0.2 text-[10px] font-bold text-red-800 cursor-help"
                              title={r.validationMessage}
                            >
                              Gagal ✗
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : null}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-6 py-4">
          <Button variant="secondary" onClick={onClose} disabled={importing}>
            Tutup
          </Button>

          {parsedRows.length > 0 && (
            <Button
              onClick={handleImport}
              disabled={importing || validCount === 0}
              className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5 text-xs shadow-xs"
            >
              {importing ? (
                <>Mengimpor Jadwal...</>
              ) : (
                <>
                  <FileSpreadsheet size={14} />
                  Impor {validCount} Jadwal Sekarang
                </>
              )}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}
