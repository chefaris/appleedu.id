import type { Quiz } from './api'

function setupReferenceSheetAndValidation(wb: any, ws: any, maxRows: number = 300) {
  // Worksheet Referensi (disembunyikan) untuk menyediakan opsi dropdown yang kompatibel dengan semua versi Excel
  const refWs = wb.addWorksheet('Referensi')
  refWs.state = 'hidden'

  const types = ['Pilihan Ganda', 'Benar / Salah', 'Essay']
  types.forEach((t, i) => {
    refWs.getCell(`A${i + 1}`).value = t
  })

  const keys = ['A', 'B', 'C', 'D', 'E', 'Benar', 'Salah']
  keys.forEach((k, i) => {
    refWs.getCell(`B${i + 1}`).value = k
  })

  // Pasang Data Validation (Dropdown) ke baris 2 sampai maxRows
  for (let r = 2; r <= maxRows; r++) {
    // Dropdown Tipe Soal (Kolom B)
    ws.getCell(`B${r}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: [`Referensi!$A$1:$A$${types.length}`],
      showErrorMessage: true,
      errorTitle: 'Tipe Soal Tidak Valid',
      error: 'Silakan pilih tipe soal dari dropdown: Pilihan Ganda, Benar / Salah, atau Essay.',
    }

    // Dropdown Kunci Jawaban (Kolom I)
    ws.getCell(`I${r}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: [`Referensi!$B$1:$B$${keys.length}`],
      showErrorMessage: false,
    }
  }
}

export async function exportQuizQuestionsToExcel(quiz: Quiz) {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = 'appleEdu'
  wb.created = new Date()

  const ws = wb.addWorksheet('Daftar Soal')

  ws.columns = [
    { header: 'No', key: 'no', width: 6 },
    { header: 'Tipe Soal', key: 'type', width: 18 },
    { header: 'Pertanyaan', key: 'question', width: 50 },
    { header: 'Pilihan A', key: 'opt_a', width: 25 },
    { header: 'Pilihan B', key: 'opt_b', width: 25 },
    { header: 'Pilihan C', key: 'opt_c', width: 25 },
    { header: 'Pilihan D', key: 'opt_d', width: 25 },
    { header: 'Pilihan E', key: 'opt_e', width: 25 },
    { header: 'Kunci Jawaban', key: 'key', width: 16 },
    { header: 'Poin', key: 'points', width: 10 },
  ]

  const headerRow = ws.getRow(1)
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } }
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' }
  headerRow.height = 26

  const qs = quiz.questions ?? []
  qs.forEach((qq, idx) => {
    const item = qq.bank_item ?? qq.bankItem
    if (!item) return

    let typeStr = 'Pilihan Ganda'
    if (item.type === 'true_false') typeStr = 'Benar / Salah'
    if (item.type === 'essay') typeStr = 'Essay'

    const opts = item.options ?? []
    const optTexts = opts.map((o) => o.option_text)

    let keyStr = ''
    if (item.type === 'multiple_choice') {
      const correctIdx = opts.findIndex((o) => o.is_correct)
      if (correctIdx >= 0) keyStr = String.fromCharCode(65 + correctIdx)
    } else if (item.type === 'true_false') {
      const correctOpt = opts.find((o) => o.is_correct)
      keyStr = correctOpt?.option_text || 'Benar'
    }

    const row = ws.addRow({
      no: idx + 1,
      type: typeStr,
      question: item.question,
      opt_a: optTexts[0] ?? '',
      opt_b: optTexts[1] ?? '',
      opt_c: optTexts[2] ?? '',
      opt_d: optTexts[3] ?? '',
      opt_e: optTexts[4] ?? '',
      key: keyStr,
      points: Number(qq.points) || 10,
    })

    row.alignment = { vertical: 'middle' }
    row.getCell('no').alignment = { vertical: 'middle', horizontal: 'center' }
    row.getCell('type').alignment = { vertical: 'middle', horizontal: 'center' }
    row.getCell('key').alignment = { vertical: 'middle', horizontal: 'center' }
    row.getCell('points').alignment = { vertical: 'middle', horizontal: 'center' }
  })

  // Pasang Dropdown untuk Tipe Soal dan Kunci Jawaban
  const maxRows = Math.max(qs.length + 50, 100)
  setupReferenceSheetAndValidation(wb, ws, maxRows)

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  const safeTitle = (quiz.title || 'Quiz').replace(/[^a-zA-Z0-9_\-]/g, '_')
  a.href = url
  a.download = `Soal_${safeTitle}.xlsx`
  a.click()
  URL.revokeObjectURL(url)
}

export async function downloadQuizTemplateExcel() {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = 'appleEdu'

  const ws = wb.addWorksheet('Template Soal')

  ws.columns = [
    { header: 'No', key: 'no', width: 6 },
    { header: 'Tipe Soal', key: 'type', width: 18 },
    { header: 'Pertanyaan', key: 'question', width: 50 },
    { header: 'Pilihan A', key: 'opt_a', width: 25 },
    { header: 'Pilihan B', key: 'opt_b', width: 25 },
    { header: 'Pilihan C', key: 'opt_c', width: 25 },
    { header: 'Pilihan D', key: 'opt_d', width: 25 },
    { header: 'Pilihan E', key: 'opt_e', width: 25 },
    { header: 'Kunci Jawaban', key: 'key', width: 16 },
    { header: 'Poin', key: 'points', width: 10 },
  ]

  const headerRow = ws.getRow(1)
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  headerRow.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } }
  headerRow.alignment = { vertical: 'middle', horizontal: 'center' }
  headerRow.height = 26

  // Contoh baris 1 (Pilihan Ganda)
  const r1 = ws.addRow({
    no: 1,
    type: 'Pilihan Ganda',
    question: 'Protokol keamanan web aman HTTPS beroperasi pada port berapa secara default?',
    opt_a: '443',
    opt_b: '80',
    opt_c: '21',
    opt_d: '3306',
    opt_e: '',
    key: 'A',
    points: 10,
  })

  // Contoh baris 2 (Benar / Salah)
  const r2 = ws.addRow({
    no: 2,
    type: 'Benar / Salah',
    question: 'HTML adalah bahasa pemrograman untuk pengolahan logika di backend server.',
    opt_a: 'Benar',
    opt_b: 'Salah',
    opt_c: '',
    opt_d: '',
    opt_e: '',
    key: 'B',
    points: 10,
  })

  // Contoh baris 3 (Essay)
  const r3 = ws.addRow({
    no: 3,
    type: 'Essay',
    question: 'Jelaskan perbedaan mendasar antara autentikasi berbasis Session dan Token pada aplikasi web modern!',
    opt_a: '',
    opt_b: '',
    opt_c: '',
    opt_d: '',
    opt_e: '',
    key: '',
    points: 20,
  })

  ;[r1, r2, r3].forEach((r) => {
    r.alignment = { vertical: 'middle' }
    r.getCell('no').alignment = { vertical: 'middle', horizontal: 'center' }
    r.getCell('type').alignment = { vertical: 'middle', horizontal: 'center' }
    r.getCell('key').alignment = { vertical: 'middle', horizontal: 'center' }
    r.getCell('points').alignment = { vertical: 'middle', horizontal: 'center' }
  })

  // Pasang Dropdown untuk Tipe Soal (Kolom B) dan Kunci Jawaban (Kolom I) hingga 250 baris ke bawah
  setupReferenceSheetAndValidation(wb, ws, 250)

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'Template_Import_Soal_AppleEdu.xlsx'
  a.click()
  URL.revokeObjectURL(url)
}
