import { useState, useRef } from 'react'
import { Download, FileSpreadsheet, UploadCloud, X, CheckCircle2, AlertCircle } from 'lucide-react'
import { Button, Badge } from '@/components/ui'
import { quizApi } from './api'
import { downloadQuizTemplateExcel } from './quizExport'

export interface ParsedQuestionRow {
  type: 'multiple_choice' | 'true_false' | 'essay'
  question: string
  default_points: number
  keyDisplay?: string
  options?: Array<{ option_text: string; is_correct: boolean }>
}

interface QuizImportModalProps {
  isOpen: boolean
  onClose: () => void
  quizId: number
  onImported: (count: number) => Promise<void> | void
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'object') {
    if ('text' in (value as Record<string, unknown>)) return String((value as Record<string, unknown>).text ?? '')
    if ('result' in (value as Record<string, unknown>)) return String((value as Record<string, unknown>).result ?? '')
  }
  return String(value).trim()
}

export default function QuizImportModal({ isOpen, onClose, quizId, onImported }: QuizImportModalProps) {
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [downloadingTemplate, setDownloadingTemplate] = useState(false)
  const [parseError, setParseError] = useState('')
  const [parsedQuestions, setParsedQuestions] = useState<ParsedQuestionRow[]>([])
  const fileInputRef = useRef<HTMLInputElement>(null)

  if (!isOpen) return null

  function resetState() {
    setFile(null)
    setParseError('')
    setParsedQuestions([])
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  function handleClose() {
    if (busy) return
    resetState()
    onClose()
  }

  async function handleDownloadTemplate() {
    setDownloadingTemplate(true)
    try {
      await downloadQuizTemplateExcel()
    } finally {
      setDownloadingTemplate(false)
    }
  }

  async function handleFileChange(selected: File | null) {
    resetState()
    if (!selected) return

    if (!selected.name.toLowerCase().endsWith('.xlsx')) {
      setParseError('Format file tidak didukung. Mohon pilih file Excel (.xlsx).')
      return
    }

    setFile(selected)
    setBusy(true)

    try {
      const { Workbook } = await import('exceljs')
      const workbook = new Workbook()
      await workbook.xlsx.load(await selected.arrayBuffer())
      const worksheet = workbook.worksheets[0]

      if (!worksheet || worksheet.rowCount < 2) {
        throw new Error('File Excel kosong atau belum memiliki data soal di bawah header.')
      }

      const questions: ParsedQuestionRow[] = []

      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return // Skip header row

        const typeRaw = cellText(row.getCell(2).value).toLowerCase()
        const questionText = cellText(row.getCell(3).value)
        const optA = cellText(row.getCell(4).value)
        const optB = cellText(row.getCell(5).value)
        const optC = cellText(row.getCell(6).value)
        const optD = cellText(row.getCell(7).value)
        const optE = cellText(row.getCell(8).value)
        const keyRaw = cellText(row.getCell(9).value).toUpperCase()
        const pointsRaw = Number(cellText(row.getCell(10).value))
        const points = Number.isFinite(pointsRaw) && pointsRaw > 0 ? pointsRaw : 10

        if (!questionText) return // Abaikan baris tanpa pertanyaan

        // Deteksi Tipe Soal
        let type: 'multiple_choice' | 'true_false' | 'essay' = 'multiple_choice'
        if (typeRaw.includes('benar') || typeRaw.includes('salah') || typeRaw.includes('true') || typeRaw.includes('false')) {
          type = 'true_false'
        } else if (typeRaw.includes('essay') || typeRaw.includes('esai') || typeRaw.includes('uraian')) {
          type = 'essay'
        }

        if (type === 'essay') {
          questions.push({
            type: 'essay',
            question: questionText,
            default_points: points,
            keyDisplay: '— (Manual Guru)',
            options: [],
          })
        } else if (type === 'true_false') {
          const isSalah = keyRaw === 'B' || keyRaw.includes('SALAH') || keyRaw.includes('FALSE')
          questions.push({
            type: 'true_false',
            question: questionText,
            default_points: points,
            keyDisplay: isSalah ? 'Salah' : 'Benar',
            options: [
              { option_text: 'Benar', is_correct: !isSalah },
              { option_text: 'Salah', is_correct: isSalah },
            ],
          })
        } else {
          // Multiple Choice
          const rawOptions = [optA, optB, optC, optD, optE].filter((t) => t !== '')
          if (rawOptions.length < 2) {
            // Jika opsi kurang dari 2, fallback ke essay atau default
            rawOptions.push('Opsi A', 'Opsi B')
          }

          let correctIdx = -1
          if (keyRaw === 'A' || keyRaw === '1') correctIdx = 0
          else if (keyRaw === 'B' || keyRaw === '2') correctIdx = 1
          else if (keyRaw === 'C' || keyRaw === '3') correctIdx = 2
          else if (keyRaw === 'D' || keyRaw === '4') correctIdx = 3
          else if (keyRaw === 'E' || keyRaw === '5') correctIdx = 4
          else {
            correctIdx = rawOptions.findIndex((t) => t.toUpperCase() === keyRaw)
          }

          if (correctIdx < 0) correctIdx = 0 // Default ke opsi A jika tidak dicocokkan

          const options = rawOptions.map((text, idx) => ({
            option_text: text,
            is_correct: idx === correctIdx,
          }))

          questions.push({
            type: 'multiple_choice',
            question: questionText,
            default_points: points,
            keyDisplay: String.fromCharCode(65 + correctIdx),
            options,
          })
        }
      })

      if (questions.length === 0) {
        throw new Error('Tidak ada data soal yang valid ditemukan di dalam file Excel.')
      }

      setParsedQuestions(questions)
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Gagal membaca isi file Excel.')
      setParsedQuestions([])
    } finally {
      setBusy(false)
    }
  }

  async function handleImportSubmit() {
    if (parsedQuestions.length === 0) return
    setBusy(true)
    setParseError('')

    try {
      const payload = parsedQuestions.map((q) => ({
        type: q.type,
        question: q.question,
        default_points: q.default_points,
        options: q.options,
      }))

      const res = await quizApi.teacher.bulkCreateQuestions(quizId, payload)
      await onImported(res.data?.count || payload.length)
      handleClose()
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Gagal mengimpor soal ke database.')
    } finally {
      setBusy(false)
    }
  }

  const mcCount = parsedQuestions.filter((q) => q.type === 'multiple_choice').length
  const tfCount = parsedQuestions.filter((q) => q.type === 'true_false').length
  const essayCount = parsedQuestions.filter((q) => q.type === 'essay').length

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden my-8 animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between border-b border-slate-100 p-5 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-blue-100 text-blue-600">
              <FileSpreadsheet size={18} />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">Impor Soal dari Excel</h3>
              <p className="text-xs text-slate-500">Unggah file naskah soal format .xlsx ke kuis ini</p>
            </div>
          </div>
          <button
            onClick={handleClose}
            disabled={busy}
            className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-200/60 hover:text-slate-600 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Download Template Banner */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-100 bg-blue-50/60 p-4 text-xs">
            <div className="space-y-0.5">
              <p className="font-semibold text-blue-900">Belum punya template format Excel?</p>
              <p className="text-blue-700">Unduh template standar resmi yang sudah dilengkapi contoh pengisian.</p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDownloadTemplate}
              disabled={downloadingTemplate}
              className="gap-1.5 bg-white shadow-xs border-blue-200 hover:bg-blue-50 text-blue-700"
            >
              <Download size={13} />
              <span>{downloadingTemplate ? 'Mengunduh...' : 'Unduh Template Excel'}</span>
            </Button>
          </div>

          {/* Upload Area */}
          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx"
              className="hidden"
              onChange={(e) => void handleFileChange(e.target.files?.[0] ?? null)}
            />
            <div
              onClick={() => fileInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-6 text-center hover:border-blue-400 hover:bg-blue-50/20 transition-all cursor-pointer"
            >
              <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white shadow-xs border border-slate-200 text-slate-500">
                <UploadCloud size={24} className="text-blue-600" />
              </div>
              <p className="text-sm font-semibold text-slate-700">
                {file ? file.name : 'Klik untuk memilih file Excel (.xlsx)'}
              </p>
              <p className="text-xs text-slate-400">
                {file ? `${(file.size / 1024).toFixed(1)} KB` : 'Mendukung format Microsoft Excel (.xlsx)'}
              </p>
            </div>
          </div>

          {parseError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{parseError}</span>
            </div>
          )}

          {/* Preview Parsed Questions */}
          {parsedQuestions.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-700">
                  Ringkasan Soal Terdeteksi ({parsedQuestions.length} Butir):
                </span>
                <div className="flex gap-1.5">
                  {mcCount > 0 && <Badge tone="blue">{mcCount} PG</Badge>}
                  {tfCount > 0 && <Badge tone="amber">{tfCount} Benar/Salah</Badge>}
                  {essayCount > 0 && <Badge tone="slate">{essayCount} Uraian</Badge>}
                </div>
              </div>

              <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 divide-y divide-slate-100 text-xs">
                {parsedQuestions.map((q, idx) => (
                  <div key={idx} className="flex items-center gap-3 p-3 hover:bg-slate-50">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-slate-900 text-[10px] font-bold text-white">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-800 truncate">{q.question}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {q.type === 'multiple_choice' ? 'Pilihan Ganda' : q.type === 'true_false' ? 'Benar / Salah' : 'Uraian'} • Kunci: {q.keyDisplay} • {q.default_points} poin
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-slate-100 p-4 bg-slate-50/50">
          <Button variant="secondary" onClick={handleClose} disabled={busy}>
            Batal
          </Button>
          <Button
            variant="dark"
            onClick={handleImportSubmit}
            disabled={busy || parsedQuestions.length === 0}
            className="gap-1.5 bg-blue-600 hover:bg-blue-700 text-white"
          >
            <CheckCircle2 size={15} />
            <span>{busy ? 'Mengimpor...' : `Impor ${parsedQuestions.length} Soal Sekarang`}</span>
          </Button>
        </div>
      </div>
    </div>
  )
}
