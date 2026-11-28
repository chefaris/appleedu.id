import { useMemo, useState, type ChangeEvent } from 'react'
import { Download, FileUp, LoaderCircle, X } from 'lucide-react'
import type { CellValue } from 'exceljs'
import { Button, Card } from '@/components/ui'
import {
  academicApi,
  type AcademicYear,
  type ClassGroup,
  type Major,
  type Semester,
  type Subject,
  type Teacher,
  type Student,
} from '@/features/academic/api'
import type { AcademicTab } from '@/pages/AdminAcademic'

type ImportSpec = {
  title: string
  resource: string
  columns: string[]
  idColumns: string[]
  required: string[]
  sampleRow: string[]
  help: string
}

const FIELD_ALIASES: Record<string, string> = {
  nama: 'name',
  nama_lengkap: 'name',
  nama_rombel: 'name',
  nama_kelas: 'name',
  tanggal_mulai: 'starts_on',
  tgl_mulai: 'starts_on',
  tanggal_selesai: 'ends_on',
  tgl_selesai: 'ends_on',
  aktif: 'is_active',
  status_aktif: 'is_active',
  id_tahun_ajaran: 'academic_year_id',
  tahun_ajaran_id: 'academic_year_id',
  semester_ke: 'number',
  nomor_semester: 'number',
  kode: 'code',
  kode_jurusan: 'code',
  kode_mapel: 'code',
  deskripsi: 'description',
  keterangan: 'description',
  id_jurusan: 'major_id',
  jurusan_id: 'major_id',
  id_wali_kelas: 'homeroom_teacher_id',
  wali_kelas_id: 'homeroom_teacher_id',
  tingkat: 'grade_level',
  tingkat_kelas: 'grade_level',
  kapasitas: 'capacity',
  kategori: 'category',
  kata_sandi: 'password',
  nip: 'employee_no',
  nomor_induk_pegawai: 'employee_no',
  telepon: 'phone',
  no_telepon: 'phone',
  no_hp: 'phone',
  keahlian: 'expertise',
  bidang_keahlian: 'expertise',
  jenis_kelamin: 'gender',
  jk: 'gender',
  nama_orang_tua: 'parent_name',
  nama_ortu: 'parent_name',
  telepon_orang_tua: 'parent_phone',
  no_hp_ortu: 'parent_phone',
  id_siswa: 'student_id',
  siswa_id: 'student_id',
  id_rombel: 'class_group_id',
  rombel_id: 'class_group_id',
  id_kelas: 'class_group_id',
  tanggal_masuk: 'enrolled_at',
  tgl_masuk: 'enrolled_at',
  id_guru: 'teacher_id',
  guru_id: 'teacher_id',
  id_mapel: 'subject_id',
  mapel_id: 'subject_id',
  id_semester: 'semester_id',
  semester_id: 'semester_id',
  jam_per_minggu: 'weekly_hours',
  jam_mingguan: 'weekly_hours',
}

function normalizeHeader(raw: string): string {
  const clean = raw.trim().toLowerCase().replace(/[\s-]+/g, '_')
  return FIELD_ALIASES[clean] || clean
}

function isSampleRow(values: string[]): boolean {
  return values.some((val) => {
    const lower = val.trim().toLowerCase()
    return (
      lower.includes('[contoh]') ||
      lower.includes('(contoh)') ||
      lower.includes('[sample]') ||
      lower.startsWith('contoh.') ||
      lower.startsWith('contoh_') ||
      lower.startsWith('contoh ') ||
      lower === '[contoh]' ||
      lower === 'contoh' ||
      lower === 'sample'
    )
  })
}

const specs: Record<AcademicTab, ImportSpec> = {
  years: {
    title: 'Tahun Ajaran',
    resource: 'academic-years',
    columns: ['name', 'starts_on', 'ends_on', 'is_active'],
    idColumns: ['nama', 'tanggal_mulai', 'tanggal_selesai', 'aktif'],
    required: ['name', 'starts_on', 'ends_on'],
    sampleRow: ['[CONTOH] 2026/2027', '2026-07-15', '2027-06-20', 'ya'],
    help: 'Format tanggal: YYYY-MM-DD. Kolom aktif: pilih ya atau tidak pada dropdown.',
  },
  semesters: {
    title: 'Semester',
    resource: 'semesters',
    columns: ['academic_year_id', 'name', 'number', 'starts_on', 'ends_on', 'is_active'],
    idColumns: ['id_tahun_ajaran', 'nama', 'semester_ke', 'tanggal_mulai', 'tanggal_selesai', 'aktif'],
    required: ['academic_year_id', 'name', 'number', 'starts_on', 'ends_on'],
    sampleRow: ['1 - [CONTOH] 2025/2026', '[CONTOH] Semester Ganjil', '1', '2026-07-15', '2026-12-20', 'ya'],
    help: 'id_tahun_ajaran dapat dipilih dari dropdown (ID & Nama). semester_ke bernilai 1 atau 2.',
  },
  majors: {
    title: 'Jurusan',
    resource: 'majors',
    columns: ['code', 'name', 'description', 'is_active'],
    idColumns: ['kode', 'nama', 'deskripsi', 'aktif'],
    required: ['code', 'name'],
    sampleRow: ['PPLG', '[CONTOH] Pengembangan Perangkat Lunak dan Gim', 'Program keahlian rekayasa perangkat lunak dan gim', 'ya'],
    help: 'Kode jurusan harus unik (misal: PPLG, DKV, TKJ). Kolom aktif: pilih ya atau tidak.',
  },
  classes: {
    title: 'Kelas / Rombel',
    resource: 'classes',
    columns: ['name', 'academic_year_id', 'major_id', 'homeroom_teacher_id', 'grade_level', 'capacity', 'is_active'],
    idColumns: ['nama_rombel', 'id_tahun_ajaran', 'id_jurusan', 'id_wali_kelas', 'tingkat', 'kapasitas', 'aktif'],
    required: ['name', 'academic_year_id', 'grade_level', 'capacity'],
    sampleRow: ['[CONTOH] X PPLG 1', '1 - [CONTOH] 2025/2026', '0 - (Belum Ditentukan)', '0 - (Belum Ditentukan)', '10', '36', 'ya'],
    help: 'Gunakan dropdown untuk memilih Tahun Ajaran, Jurusan, Wali Kelas, Tingkat (10/11/12), dan Aktif. Jurusan & Wali Kelas bersifat opsional.',
  },
  subjects: {
    title: 'Mata Pelajaran',
    resource: 'subjects',
    columns: ['code', 'name', 'category', 'description', 'is_active'],
    idColumns: ['kode', 'nama', 'kategori', 'deskripsi', 'aktif'],
    required: ['code', 'name', 'category'],
    sampleRow: ['PPLG01', '[CONTOH] Pemrograman Web & Bergerak', 'kejuruan', 'Materi dasar dan implementasi web/mobile', 'ya'],
    help: 'Kategori dapat dipilih dari dropdown: umum, kejuruan, atau muatan_lokal. Kode mapel harus unik.',
  },
  teachers: {
    title: 'Guru',
    resource: 'teachers',
    columns: ['name', 'username', 'email', 'password', 'employee_no', 'phone', 'expertise'],
    idColumns: ['nama', 'username', 'email', 'password', 'nip', 'telepon', 'keahlian'],
    required: ['name', 'username', 'email', 'password'],
    sampleRow: ['[CONTOH] Budi Santoso, S.Kom.', 'contoh.guru', 'contoh.guru@sekolah.sch.id', 'GuruJuara2026!', '198501012010011001', '081234567890', 'Rekayasa Perangkat Lunak'],
    help: 'Password awal minimal 10 karakter. Username dan email harus unik. NIP dan keahlian bersifat opsional.',
  },
  students: {
    title: 'Siswa',
    resource: 'students',
    columns: ['name', 'username', 'email', 'password', 'nis', 'nisn', 'gender', 'phone', 'parent_name', 'parent_phone'],
    idColumns: ['nama', 'username', 'email', 'password', 'nis', 'nisn', 'jenis_kelamin', 'telepon', 'nama_orang_tua', 'telepon_orang_tua'],
    required: ['name', 'username', 'email', 'password', 'nis'],
    sampleRow: ['[CONTOH] Dimas Pratama Putra', 'contoh.siswa', 'contoh.siswa@sekolah.sch.id', 'SiswaJuara2026!', '2026101', '0062601001', 'L', '081298765432', 'Hendra Pratama', '081298765433'],
    help: 'Password awal minimal 10 karakter. jenis_kelamin dapat dipilih dari dropdown (L atau P). Username, email, dan NIS harus unik.',
  },
  enrollments: {
    title: 'Enrollment',
    resource: 'enrollments',
    columns: ['student_id', 'class_group_id', 'enrolled_at', 'status'],
    idColumns: ['id_siswa', 'id_rombel', 'tanggal_masuk', 'status'],
    required: ['student_id', 'class_group_id'],
    sampleRow: ['1 - [CONTOH] Dimas Pratama Putra', '1 - [CONTOH] X PPLG 1', '2026-07-15', 'active'],
    help: 'Pilih Siswa dan Kelas/Rombel langsung dari dropdown referensi. Status: active, completed, atau transferred.',
  },
  assignments: {
    title: 'Penugasan Guru',
    resource: 'teaching-assignments',
    columns: ['teacher_id', 'subject_id', 'class_group_id', 'semester_id', 'weekly_hours'],
    idColumns: ['id_guru', 'id_mapel', 'id_rombel', 'id_semester', 'jam_per_minggu'],
    required: ['teacher_id', 'subject_id', 'class_group_id', 'semester_id', 'weekly_hours'],
    sampleRow: ['1 - [CONTOH] Budi Santoso, S.Kom.', '1 - [CONTOH] Pemrograman Web', '1 - [CONTOH] X PPLG 1', '1 - [CONTOH] Semester Ganjil', '4'],
    help: 'Pilih Guru, Mapel, Rombel, dan Semester langsung dari dropdown referensi. jam_per_minggu berupa angka (JP).',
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
  const [downloading, setDownloading] = useState(false)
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
      const normalizedHeaders = Array.from({ length: headerRow.cellCount }, (_, index) => normalizeHeader(cellText(headerRow.getCell(index + 1).value).trim()))
      while (normalizedHeaders.length && !normalizedHeaders[normalizedHeaders.length - 1]) normalizedHeaders.pop()
      if (!normalizedHeaders.length) throw new Error('Worksheet pertama belum berisi header di baris pertama.')
      if (new Set(normalizedHeaders).size !== normalizedHeaders.length) throw new Error('Nama kolom tidak boleh duplikat.')
      setHeaders(normalizedHeaders)
      const parsedRows: SpreadsheetRow[] = []
      worksheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return
        const values = normalizedHeaders.map((_, index) => cellText(row.getCell(index + 1).value))
        if (!values.some(value => value.trim() !== '')) return
        if (isSampleRow(values)) return
        parsedRows.push({ line: rowNumber, values })
      })
      setRows(parsedRows)
      if (!parsedRows.length) setParseError('Tambahkan setidaknya satu baris data (selain baris contoh) pada worksheet pertama.')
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
    setDownloading(true)
    try {
      const { Workbook } = await import('exceljs')
      const workbook = new Workbook()
      workbook.creator = 'appleEdu'
      workbook.subject = `Template import ${spec.title}`

      // Ambil data master untuk pilihan dropdown (jika tab membutuhkan relasi ID)
      let masterYears: AcademicYear[] = []
      let masterMajors: Major[] = []
      let masterTeachers: Teacher[] = []
      let masterClasses: ClassGroup[] = []
      let masterSubjects: Subject[] = []
      let masterSemesters: Semester[] = []
      let masterStudents: Student[] = []

      if (tab === 'classes') {
        const [yRes, mRes, tRes] = await Promise.all([
          academicApi.years().catch(() => ({ data: [] })),
          academicApi.majors().catch(() => ({ data: [] })),
          academicApi.teachers().catch(() => ({ data: [] })),
        ])
        masterYears = yRes.data || []
        masterMajors = mRes.data || []
        masterTeachers = tRes.data || []
      } else if (tab === 'semesters') {
        const yRes = await academicApi.years().catch(() => ({ data: [] }))
        masterYears = yRes.data || []
      } else if (tab === 'enrollments') {
        const [sRes, cRes] = await Promise.all([
          academicApi.students().catch(() => ({ data: [] })),
          academicApi.classes().catch(() => ({ data: [] })),
        ])
        masterStudents = sRes.data || []
        masterClasses = cRes.data || []
      } else if (tab === 'assignments') {
        const [tRes, subRes, cRes, semRes] = await Promise.all([
          academicApi.teachers().catch(() => ({ data: [] })),
          academicApi.subjects().catch(() => ({ data: [] })),
          academicApi.classes().catch(() => ({ data: [] })),
          academicApi.semesters().catch(() => ({ data: [] })),
        ])
        masterTeachers = tRes.data || []
        masterSubjects = subRes.data || []
        masterClasses = cRes.data || []
        masterSemesters = semRes.data || []
      }

      // Siapkan kolom referensi data master untuk dropdown
      type RefCol = { key: string; header: string; items: string[] }
      const refCols: RefCol[] = []

      if (tab === 'classes') {
        refCols.push({
          key: 'academic_year_id',
          header: 'Daftar Tahun Ajaran',
          items: masterYears.length > 0 ? masterYears.map(y => `${y.id} - ${y.name}`) : ['1 - 2025/2026'],
        })
        refCols.push({
          key: 'major_id',
          header: 'Daftar Jurusan',
          items: ['0 - (Belum Ditentukan)', ...masterMajors.map(m => `${m.id} - ${m.code} (${m.name})`)],
        })
        refCols.push({
          key: 'homeroom_teacher_id',
          header: 'Daftar Wali Kelas',
          items: ['0 - (Belum Ditentukan)', ...masterTeachers.map(t => `${t.id} - ${t.name}`)],
        })
      } else if (tab === 'semesters') {
        refCols.push({
          key: 'academic_year_id',
          header: 'Daftar Tahun Ajaran',
          items: masterYears.length > 0 ? masterYears.map(y => `${y.id} - ${y.name}`) : ['1 - 2025/2026'],
        })
      } else if (tab === 'enrollments') {
        refCols.push({
          key: 'student_id',
          header: 'Daftar Siswa',
          items: masterStudents.length > 0 ? masterStudents.map(s => `${s.id} - ${s.name}${s.student_profile?.nis ? ` (${s.student_profile.nis})` : ''}`) : ['1 - Contoh Siswa (2026101)'],
        })
        refCols.push({
          key: 'class_group_id',
          header: 'Daftar Rombel / Kelas',
          items: masterClasses.length > 0 ? masterClasses.map(c => `${c.id} - ${c.name}`) : ['1 - Contoh Kelas'],
        })
      } else if (tab === 'assignments') {
        refCols.push({
          key: 'teacher_id',
          header: 'Daftar Guru',
          items: masterTeachers.length > 0 ? masterTeachers.map(t => `${t.id} - ${t.name}`) : ['1 - Contoh Guru'],
        })
        refCols.push({
          key: 'subject_id',
          header: 'Daftar Mata Pelajaran',
          items: masterSubjects.length > 0 ? masterSubjects.map(s => `${s.id} - ${s.code} (${s.name})`) : ['1 - Contoh Mapel'],
        })
        refCols.push({
          key: 'class_group_id',
          header: 'Daftar Rombel / Kelas',
          items: masterClasses.length > 0 ? masterClasses.map(c => `${c.id} - ${c.name}`) : ['1 - Contoh Kelas'],
        })
        refCols.push({
          key: 'semester_id',
          header: 'Daftar Semester',
          items: masterSemesters.length > 0 ? masterSemesters.map(s => `${s.id} - ${s.name}${s.academic_year?.name ? ` (${s.academic_year.name})` : ''}`) : ['1 - Semester Ganjil'],
        })
      }

      // Worksheet 'Referensi Data'
      const refColFormulaMap = new Map<string, string>()
      if (refCols.length > 0) {
        const refSheet = workbook.addWorksheet('Referensi Data')
        refSheet.addRow(refCols.map(c => c.header))
        const refHeaderRow = refSheet.getRow(1)
        refHeaderRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 }
        refHeaderRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF334155' } }
        refHeaderRow.alignment = { vertical: 'middle', horizontal: 'center' }
        refHeaderRow.height = 24

        const maxItemCount = Math.max(...refCols.map(c => c.items.length), 1)
        for (let r = 0; r < maxItemCount; r++) {
          const rowVals = refCols.map(c => c.items[r] || '')
          refSheet.addRow(rowVals)
        }

        refCols.forEach((col, idx) => {
          const letter = String.fromCharCode(65 + idx)
          const endRow = col.items.length + 1
          refColFormulaMap.set(col.key, `'Referensi Data'!$${letter}$2:$${letter}$${endRow}`)
          const maxLen = Math.max(col.header.length, ...col.items.map(it => it.length), 16)
          refSheet.getColumn(idx + 1).width = Math.min(50, maxLen + 4)
        })
      }

      // Susun baris contoh realistis sesuai pilihan dropdown
      const sampleRow = [...spec.sampleRow]
      spec.columns.forEach((field, colIdx) => {
        const refCol = refCols.find(c => c.key === field)
        if (refCol && refCol.items.length > 0) {
          // Bila opsi pertama adalah 0 (belum ditentukan), gunakan opsi kedua jika ada
          sampleRow[colIdx] = refCol.items[1] || refCol.items[0]
        }
      })

      // Worksheet 'Data'
      const worksheet = workbook.addWorksheet('Data')
      worksheet.addRow(spec.idColumns)
      const headerRow = worksheet.getRow(1)
      headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 }
      headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } }
      headerRow.alignment = { vertical: 'middle', horizontal: 'center' }
      headerRow.height = 26

      worksheet.addRow(sampleRow)
      const sampleRowRef = worksheet.getRow(2)
      sampleRowRef.font = { italic: true, color: { argb: 'FF334155' }, size: 10 }
      sampleRowRef.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } } // soft amber tint
      sampleRowRef.alignment = { vertical: 'middle' }
      sampleRowRef.height = 24

      worksheet.views = [{ state: 'frozen', ySplit: 1 }]
      worksheet.columns = spec.idColumns.map((column, idx) => {
        const sampleVal = sampleRow[idx] || ''
        const maxLen = Math.max(column.length, sampleVal.length)
        return { width: Math.max(22, Math.min(45, maxLen + 5)) }
      })

      // Terapkan Data Validation (Dropdown) baris 2 s.d 250
      spec.columns.forEach((field, idx) => {
        const colIdx = idx + 1
        let validationFormula: string | null = null

        if (refColFormulaMap.has(field)) {
          validationFormula = refColFormulaMap.get(field)!
        } else if (field === 'is_active') {
          validationFormula = '"ya, tidak"'
        } else if (field === 'grade_level') {
          validationFormula = '"10, 11, 12"'
        } else if (field === 'number') {
          validationFormula = '"1, 2"'
        } else if (field === 'category') {
          validationFormula = '"umum, kejuruan, muatan_lokal"'
        } else if (field === 'gender') {
          validationFormula = '"L, P"'
        } else if (field === 'status' && tab === 'enrollments') {
          validationFormula = '"active, completed, transferred"'
        }

        if (validationFormula) {
          for (let r = 2; r <= 250; r++) {
            worksheet.getCell(r, colIdx).dataValidation = {
              type: 'list',
              allowBlank: true,
              formulae: [validationFormula],
              showErrorMessage: true,
              errorTitle: 'Pilihan Tidak Valid',
              error: 'Silakan pilih nilai yang valid dari daftar dropdown.',
            }
          }
        }
      })

      // Worksheet 'Petunjuk'
      const instructions = workbook.addWorksheet('Petunjuk')
      instructions.addRows([
        [`PETUNJUK PENGISIAN TEMPLATE IMPORT: ${spec.title.toUpperCase()}`],
        [''],
        ['1. Worksheet "Data":'],
        ['   - Kolom yang memiliki tanda panah dropdown dapat diklik langsung untuk memilih data yang valid.'],
        ['   - ID dan Nama data master terisi otomatis dari sistem agar Anda tidak perlu mengingat ID angka.'],
        ['   - Mulai isi data baru Anda pada baris ke-3 (atau mengganti baris ke-2).'],
        [''],
        ['2. Baris ke-2 (Warna Kuning Amber) adalah CONTOH PENGISIAN:'],
        ['   - SAAT DI-IMPORT, BARIS CONTOH INI OTOMATIS TIDAK TERDETEKSI / DILEWATI (tidak tersimpan ke database).'],
        [''],
        ['3. Worksheet "Referensi Data" (jika tersedia):'],
        ['   - Berisi daftar master data terbaru dari sekolah (Tahun Ajaran, Jurusan, Guru, Siswa, dll).'],
        ['   - Data ini digunakan sebagai sumber pilihan dropdown pada worksheet "Data".'],
        [''],
        ['4. Aturan penting:'],
        ['   - Jangan mengubah atau menghapus susunan nama kolom di baris pertama (header).'],
        [`   - Kolom wajib: ${spec.idColumns.filter((_, idx) => spec.required.includes(spec.columns[idx])).join(', ')}.`],
        [`   - Catatan spesifik: ${spec.help}`],
      ])
      instructions.getColumn(1).width = 110
      instructions.getRow(1).font = { bold: true, size: 13, color: { argb: 'FF1E293B' } }
      instructions.getRow(3).font = { bold: true, color: { argb: 'FF1D4ED8' } }
      instructions.getRow(8).font = { bold: true, color: { argb: 'FFB45309' } }
      instructions.getRow(9).font = { bold: true, color: { argb: 'FFB45309' } }
      instructions.getRow(11).font = { bold: true, color: { argb: 'FF1D4ED8' } }
      instructions.getRow(15).font = { bold: true, color: { argb: 'FF1E293B' } }

      const buffer = await workbook.xlsx.writeBuffer()
      const url = URL.createObjectURL(new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }))
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `template-${tab}.xlsx`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (err) {
      console.error('Gagal membuat template:', err)
      setParseError('Gagal menyiapkan template Excel dengan dropdown. Silakan coba lagi.')
    } finally {
      setDownloading(false)
    }
  }

  return <div className="fixed inset-0 z-[90] grid place-items-center overflow-y-auto bg-slate-950/45 p-4 backdrop-blur-sm" onMouseDown={event => { if (event.target === event.currentTarget && !busy) onClose() }}>
    <Card role="dialog" aria-modal="true" aria-labelledby="academic-import-title" className="my-auto w-full max-w-2xl overflow-hidden p-0">
      <div className="flex items-start justify-between border-b border-slate-100 p-5">
      <div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-blue-600">Import master akademik</p><h2 id="academic-import-title" className="mt-1 text-xl font-semibold">Import {spec.title}</h2><p className="mt-1 text-sm text-slate-500">Unduh template Excel berformat Bahasa Indonesia, lengkapi datanya, lalu unggah file .xlsx.</p></div>
        <Button variant="ghost" size="icon" disabled={busy} aria-label="Tutup import" onClick={onClose}><X size={18}/></Button>
      </div>
      <div className="space-y-5 p-5">
        <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold">Template Excel: {spec.title}</p>
              <p className="mt-1 text-xs text-slate-600">Kolom Bahasa Indonesia: {spec.idColumns.join(', ')}</p>
            </div>
            <Button variant="secondary" disabled={busy || downloading} onClick={()=>void downloadTemplate()}>
              {downloading ? <LoaderCircle size={15} className="animate-spin" /> : <Download size={15}/>}
              {downloading ? 'Menyiapkan template…' : 'Unduh template Excel (.xlsx)'}
            </Button>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-600">{spec.help}</p>
          <div className="mt-3 flex items-start gap-2 rounded-lg bg-white/80 p-2.5 text-xs text-slate-700 border border-blue-100/80">
            <span className="font-semibold text-blue-700 shrink-0">✨ Dilengkapi Dropdown:</span>
            <span>File template Excel kini dilengkapi dropdown otomatis untuk data master (seperti ID &amp; Nama Tahun Ajaran, Jurusan, Wali Kelas, dll) agar pengguna awam tidak bingung atau salah ketik ID.</span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500">
            Kolom wajib: {spec.idColumns.filter((_, idx) => spec.required.includes(spec.columns[idx])).join(', ')}. Baris pertama data berisi contoh yang otomatis dilewati sistem saat di-import.
          </p>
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
      let numVal: number | null = null
      const dropdownMatch = value.match(/^(\d+)\s*[-:]/)
      if (dropdownMatch) {
        numVal = parseInt(dropdownMatch[1], 10)
      } else {
        const parsed = Number(value)
        if (!Number.isNaN(parsed)) {
          numVal = parsed
        }
      }

      if (numVal === null || !Number.isInteger(numVal)) {
        throw new Error(`Kolom "${field}" harus berupa pilihan yang valid atau angka ID.`)
      }

      if (numVal === 0 && optionalFields.has(field)) {
        payload[field] = null
      } else {
        payload[field] = numVal
      }
    } else if (booleanFields.has(field)) {
      const normalized = value.toLowerCase()
      if (!['true', 'false', '1', '0', 'yes', 'no', 'ya', 'tidak'].includes(normalized)) {
        throw new Error(`Kolom "${field}" harus bernilai true/false atau ya/tidak.`)
      }
      payload[field] = ['true', '1', 'yes', 'ya'].includes(normalized)
    } else if (field === 'status') {
      const norm = value.toLowerCase()
      if (norm === 'aktif') payload[field] = 'active'
      else if (norm === 'selesai') payload[field] = 'completed'
      else if (norm === 'pindah') payload[field] = 'transferred'
      else payload[field] = norm
    } else if (field === 'gender') {
      payload[field] = value.toUpperCase()
    } else {
      payload[field] = value
    }
  }
  return payload
}
