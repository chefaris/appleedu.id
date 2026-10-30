import { useMemo, useState, type ChangeEvent } from 'react'
import { Download, FileUp, LoaderCircle, X } from 'lucide-react'
import type { CellValue } from 'exceljs'
import { Button, Card } from '@/components/ui'
import { academicApi } from '@/features/academic/api'
import type { AcademicTab } from '@/pages/AdminAcademic'

type ImportSpec = {
  title: string
  resource: string
  columns: string[]
  required: string[]
  help: string
  exampleRow: (string | number | boolean)[]
}

const specs: Record<AcademicTab, ImportSpec> = {
  years: {
    title: 'Tahun Ajaran',
    resource: 'academic-years',
    columns: ['name', 'starts_on', 'ends_on', 'is_active'],
    required: ['name', 'starts_on', 'ends_on'],
    help: 'Gunakan tanggal YYYY-MM-DD. is_active memakai true/false.',
    exampleRow: ['2026/2027', '2026-07-13', '2027-06-25', true],
  },
  semesters: {
    title: 'Semester',
    resource: 'semesters',
    columns: ['academic_year_id', 'name', 'number', 'starts_on', 'ends_on', 'is_active'],
    required: ['academic_year_id', 'name', 'number', 'starts_on', 'ends_on'],
    help: 'academic_year_id adalah ID tahun ajaran. number harus 1 atau 2.',
    exampleRow: [1, 'Semester Ganjil', 1, '2026-07-13', '2026-12-19', true],
  },
  majors: {
    title: 'Jurusan',
    resource: 'majors',
    columns: ['code', 'name', 'description', 'is_active'],
    required: ['code', 'name'],
    help: 'Kode jurusan harus unik, misalnya MIPA atau IPS.',
    exampleRow: ['RPL', 'Rekayasa Perangkat Lunak', 'Program keahlian pengembangan aplikasi & software', true],
  },
  classes: {
    title: 'Kelas / Rombel',
    resource: 'classes',
    columns: ['name', 'academic_year_id', 'major_id', 'homeroom_teacher_id', 'grade_level', 'capacity', 'is_active'],
    required: ['name', 'academic_year_id', 'grade_level', 'capacity'],
    help: 'Isi ID tahun ajaran, jurusan, dan wali kelas dari data master; major_id dan homeroom_teacher_id boleh kosong.',
    exampleRow: ['X RPL 1', 1, 1, 1, 10, 36, true],
  },
  subjects: {
    title: 'Mata Pelajaran',
    resource: 'subjects',
    columns: ['code', 'name', 'category', 'description', 'is_active'],
    required: ['code', 'name', 'category'],
    help: 'category: umum, kejuruan, atau muatan_lokal. Kode harus unik.',
    exampleRow: ['PROG-01', 'Pemrograman Dasar', 'kejuruan', 'Pengantar logika pemrograman dan pembuatan program web', true],
  },
  teachers: {
    title: 'Guru',
    resource: 'teachers',
    columns: ['name', 'username', 'email', 'password', 'employee_no', 'phone', 'expertise'],
    required: ['name', 'username', 'email', 'password'],
    help: 'Password awal minimal 10 karakter. Username dan email harus unik. Kolom phone diisi no. WhatsApp aktif (contoh: 081234567890).',
    exampleRow: ['Budi Santoso, S.Pd.', 'budi.santoso', 'budi.santoso@sekolah.sch.id', 'GuruPass123!', '198501152010011002', '081234567890', 'Teknik Informatika & RPL'],
  },
  students: {
    title: 'Siswa',
    resource: 'students',
    columns: ['name', 'username', 'email', 'password', 'nis', 'nisn', 'gender', 'phone', 'parent_name', 'parent_phone'],
    required: ['name', 'username', 'email', 'password', 'nis'],
    help: 'Password awal minimal 10 karakter. gender: L atau P. Username, email, dan NIS harus unik. phone & parent_phone untuk WhatsApp.',
    exampleRow: ['Ahmad Fauzi', 'ahmad.fauzi', 'ahmad.fauzi@sekolah.sch.id', 'SiswaPass123!', '20261001', '0081234567', 'L', '082198765432', 'Bambang Siswanto', '081298765432'],
  },
  enrollments: {
    title: 'Penempatan Siswa',
    resource: 'enrollments',
    columns: ['student_id', 'class_group_id', 'enrolled_at', 'status'],
    required: ['student_id', 'class_group_id'],
    help: 'Isi ID siswa dan ID rombel. enrolled_at memakai YYYY-MM-DD; status: active, completed, atau transferred.',
    exampleRow: [1, 1, '2026-07-13', 'active'],
  },
  assignments: {
    title: 'Penugasan Guru',
    resource: 'teaching-assignments',
    columns: ['teacher_id', 'subject_id', 'class_group_id', 'semester_id', 'weekly_hours'],
    required: ['teacher_id', 'subject_id', 'class_group_id', 'semester_id', 'weekly_hours'],
    help: 'Isi ID guru, mapel, rombel, dan semester. Penugasan yang sama akan diperbarui, bukan digandakan.',
    exampleRow: [1, 1, 1, 1, 4],
  },
}

const numberFields = new Set(['academic_year_id', 'number', 'major_id', 'homeroom_teacher_id', 'grade_level', 'capacity', 'student_id', 'class_group_id', 'teacher_id', 'subject_id', 'semester_id', 'weekly_hours'])
const booleanFields = new Set(['is_active'])
const optionalFields = new Set(['description', 'major_id', 'homeroom_teacher_id', 'is_active', 'nisn', 'gender', 'phone', 'parent_name', 'parent_phone', 'employee_no', 'expertise', 'enrolled_at', 'status'])

type SpreadsheetRow = { line: number; values: string[] }
type ImportError = { line: number; message: string }

export function AcademicImportDialog({ tab, onClose, onImported }: { tab: AcademicTab; onClose: () => void; onImported: () => void | Promise<void> }) {
  const spec = specs[tab]
  const [file, setFile] = useState<File | null>(null)
  const [headers, setHeaders] = useState<string[]>([])
  const [rows, setRows] = useState<SpreadsheetRow[]>([])
  const [parseError, setParseError] = useState('')
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState(0)
  const [errors, setErrors] = useState<ImportError[]>([])
  const [imported, setImported] = useState<number | null>(null)

  const missingHeaders = useMemo(() => spec.required.filter(field => !headers.includes(field)), [headers, spec.required])
  const canImport = Boolean(file && rows.length && !parseError && !missingHeaders.length && imported === null)

  async function chooseFile(event: ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0]
    setFile(selected ?? null)
    setHeaders([])
    setRows([])
    setParseError('')
    setErrors([])
    setImported(null)
    setProgress(0)
    if (!selected) return
    if (!selected.name.toLowerCase().endsWith('.xlsx')) {
      setParseError('Pilih file Excel berformat .xlsx. Unduh template yang tersedia di jendela ini.')
      return
    }
    try {
      const { Workbook } = await import('exceljs')
      const workbook = new Workbook()
      await workbook.xlsx.load(await selected.arrayBuffer())
      const worksheet = workbook.worksheets[0]
      if (!worksheet || worksheet.rowCount < 1) throw new Error('Workbook Excel tidak memiliki worksheet atau header.')
      const headerRow = worksheet.getRow(1)
      const normalizedHeaders = Array.from({ length: headerRow.cellCount }, (_, index) => cellText(headerRow.getCell(index + 1).value).trim())
      while (normalizedHeaders.length && !normalizedHeaders[normalizedHeaders.length - 1]) normalizedHeaders.pop()
      if (!normalizedHeaders.length) throw new Error('Worksheet pertama belum berisi header di baris pertama.')
      if (new Set(normalizedHeaders).size !== normalizedHeaders.length) throw new Error('Nama kolom tidak boleh duplikat.')
      setHeaders(normalizedHeaders)
      const parsedRows: SpreadsheetRow[] = []
      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return
        const values = normalizedHeaders.map((_, index) => cellText(row.getCell(index + 1).value))
        if (values.some(value => value.trim() !== '')) parsedRows.push({ line: rowNumber, values })
      })
      setRows(parsedRows)
      if (!parsedRows.length) setParseError('Tambahkan setidaknya satu baris data di bawah header pada worksheet pertama.')
    } catch (cause) {
      setParseError(cause instanceof Error ? cause.message : 'File Excel tidak dapat dibaca.')
    }
  }

  async function importRows() {
    if (!canImport) return
    setBusy(true)
    setErrors([])
    setProgress(0)
    let successCount = 0
    const failures: ImportError[] = []
    for (let index = 0; index < rows.length; index++) {
      const row = rows[index]
      try {
        const payload = toPayload(headers, row.values, spec)
        await academicApi.save(spec.resource, null, payload)
        successCount++
      } catch (cause) {
        failures.push({
          line: row.line,
          message: cause instanceof Error ? cause.message : 'Gagal mengimpor baris ini.',
        })
      } finally {
        setProgress(index + 1)
      }
    }
    setImported(successCount)
    setErrors(failures)
    if (successCount) await onImported()
    setBusy(false)
  }

  async function downloadTemplate() {
    const { Workbook } = await import('exceljs')
    const workbook = new Workbook()
    workbook.creator = 'appleEdu'
    workbook.subject = `Template import ${spec.title}`
    const worksheet = workbook.addWorksheet('Data')
    worksheet.addRow(spec.columns)
    worksheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } }
    worksheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } }
    worksheet.views = [{ state: 'frozen', ySplit: 1 }]

    // Tambahkan baris pertama data sebagai CONTOH PENGISIAN
    worksheet.addRow(spec.exampleRow)
    const row2 = worksheet.getRow(2)
    row2.font = { italic: false, color: { argb: 'FF0F172A' } }
    row2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } }
    worksheet.getCell('A2').note = 'Baris ke-2 ini adalah CONTOH PENGISIAN format. Silakan ganti/timpa dengan data nyata Anda.'

    worksheet.columns = spec.columns.map((column, index) => {
      const exampleStr = String(spec.exampleRow[index] ?? '')
      const maxLen = Math.max(column.length, exampleStr.length)
      return { width: Math.max(18, Math.min(42, maxLen + 5)) }
    })

    const instructions = workbook.addWorksheet('Petunjuk')
    instructions.addRows([
      ['PANDUAN PENGISIAN TEMPLATE IMPORT: ' + spec.title.toUpperCase()],
      [''],
      ['1. Sheet "Data" baris pertama (Header biru) adalah nama kolom resmi, JANGAN diubah atau dihapus.'],
      ['2. Baris ke-2 (warna abu-abu muda) adalah CONTOH PENGISIAN format data. Anda dapat langsung menimpa atau menggantinya.'],
      ['3. Kolom wajib diisi: ' + spec.required.join(', ')],
      ['4. Ketentuan format: ' + spec.help],
      ['5. Setelah selesai mengisi data, simpan file sebagai .xlsx lalu unggah kembali di portal appleEdu.'],
    ])
    instructions.getColumn(1).width = 110
    instructions.getRow(1).font = { bold: true, size: 13, color: { argb: 'FF1D4ED8' } }
    const buffer = await workbook.xlsx.writeBuffer()
    const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `template-${tab}.xlsx`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  return <div className="fixed inset-0 z-[90] grid place-items-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-sm" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose() }}>
    <Card role="dialog" aria-modal="true" aria-labelledby="academic-import-title" className="my-auto w-full max-w-2xl overflow-hidden p-0">
      <div className="flex items-start justify-between border-b border-slate-100 p-5">
      <div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-blue-600">Import master akademik</p><h2 id="academic-import-title" className="mt-1 text-xl font-semibold">Import {spec.title}</h2><p className="mt-1 text-sm text-slate-500">Unduh template Excel, isi datanya, lalu unggah file .xlsx.</p></div>
        <Button variant="ghost" size="icon" disabled={busy} aria-label="Tutup import" onClick={onClose}><X size={18}/></Button>
      </div>
      <div className="space-y-5 p-5">
        <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm font-semibold">Template Excel: {spec.title}</p><p className="mt-1 text-xs text-slate-600">Kolom: {spec.columns.join(', ')}</p></div><Button variant="secondary" onClick={()=>void downloadTemplate()}><Download size={15}/>Unduh template Excel</Button></div>
          <p className="mt-3 text-xs leading-5 text-slate-600">{spec.help}</p>
          <p className="mt-2 text-[11px] text-slate-500">Baris pertama data (baris 2) pada template telah diisi contoh format. Kolom wajib: {spec.required.join(', ')}. Baris kosong akan dilewati.</p>
        </div>
        <label className="block"><span className="mb-2 block text-sm font-semibold">Pilih file Excel (.xlsx)</span><input type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={busy} onChange={event=>void chooseFile(event)} className="block w-full rounded-xl border border-slate-200 bg-white p-3 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-2 file:text-xs file:font-semibold file:text-blue-700"/>{file&&<span className="mt-2 block text-xs text-slate-500">{file.name}</span>}</label>
        {parseError&&<p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{parseError}</p>}
        {missingHeaders.length>0&&<p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Kolom wajib belum ada: {missingHeaders.join(', ')}.</p>}
        {rows.length>0&&<div className="rounded-xl bg-slate-50 p-4 text-sm"><p className="font-semibold">{rows.length} baris siap diperiksa</p><p className="mt-1 text-xs text-slate-500">Data akan diproses satu per satu. Baris gagal dilaporkan dan baris lain tetap dilanjutkan.</p></div>}
        {busy&&<div><div className="mb-2 flex items-center gap-2 text-xs font-medium text-blue-700"><LoaderCircle size={14} className="animate-spin"/>Mengimpor {progress} dari {rows.length} baris…</div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full bg-blue-600 transition-all" style={{ width: `${rows.length ? progress / rows.length * 100 : 0}%` }}/></div></div>}
        {imported!==null&&<div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{imported} dari {rows.length} baris berhasil diimpor.{errors.length?' Periksa rincian baris gagal di bawah.':''}</div>}
        {errors.length>0&&<div className="max-h-40 space-y-2 overflow-y-auto rounded-xl border border-red-100 bg-red-50 p-3">{errors.map((error,index)=><p key={`${error.line}-${index}`} className="text-xs text-red-700"><b>Baris {error.line}:</b> {error.message}</p>)}</div>}
      </div>
      <div className="flex justify-end gap-2 border-t border-slate-100 p-5"><Button variant="secondary" disabled={busy} onClick={onClose}>Tutup</Button>{imported===null&&<Button disabled={!canImport||busy} onClick={()=>void importRows()}><FileUp size={15}/>{busy?'Mengimpor…':'Import data'}</Button>}</div>
    </Card>
  </div>
}

function cellText(value: CellValue): string {
  if (value == null) return ''
  if (value instanceof Date) return value.toISOString().slice(0, 10)
  if (typeof value === 'object') {
    if ('text' in value && typeof value.text === 'string') return value.text
    if ('richText' in value) return value.richText.map(part => part.text).join('')
    if ('result' in value) return cellText(value.result)
    return ''
  }
  return String(value)
}

function toPayload(headers: string[], values: string[], spec: ImportSpec): Record<string, string | number | boolean | null> {
  const payload: Record<string, string | number | boolean | null> = {}
  for (const [index, field] of headers.entries()) {
    if (!spec.columns.includes(field)) continue
    const value = (values[index] ?? '').trim()
    if (!value) {
      if (spec.required.includes(field)) throw new Error(`Kolom wajib "${field}" harus diisi.`)
      if (optionalFields.has(field) && !booleanFields.has(field)) payload[field] = null
      continue
    }
    if (numberFields.has(field)) {
      const number = Number(value)
      if (!Number.isInteger(number)) throw new Error(`Kolom "${field}" harus berupa bilangan bulat.`)
      payload[field] = number
    } else if (booleanFields.has(field)) {
      const normalized = value.toLowerCase()
      if (!['true', 'false', '1', '0', 'yes', 'no', 'ya', 'tidak'].includes(normalized)) {
        throw new Error(`Kolom "${field}" harus bernilai true/false atau ya/tidak.`)
      }
      payload[field] = ['true', '1', 'yes', 'ya'].includes(normalized)
    } else {
      payload[field] = value
    }
  }
  return payload
}
