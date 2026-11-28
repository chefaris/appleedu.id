import type { ScheduleOptions } from './api'

export async function downloadScheduleTemplateExcel(options: ScheduleOptions) {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = 'appleEdu'
  wb.created = new Date()

  // 1. Sheet Referensi (Hidden) untuk menyediakan data dropdown validasi
  const refWs = wb.addWorksheet('Referensi')
  refWs.state = 'hidden'

  const days = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu']
  days.forEach((d, i) => {
    refWs.getCell(`A${i + 1}`).value = d
  })

  const classGroups = options.class_groups.map((cg) => cg.name)
  classGroups.forEach((cg, i) => {
    refWs.getCell(`B${i + 1}`).value = cg
  })

  const subjects = options.subjects.map((s) => s.name)
  subjects.forEach((s, i) => {
    refWs.getCell(`C${i + 1}`).value = s
  })

  const teachers = options.teachers.map((t) => t.name)
  teachers.forEach((t, i) => {
    refWs.getCell(`D${i + 1}`).value = t
  })

  // 2. Sheet Utama "Jadwal Pelajaran"
  const ws = wb.addWorksheet('Jadwal Pelajaran')

  ws.columns = [
    { header: 'No', key: 'no', width: 6 },
    { header: 'Rombel / Kelas', key: 'class_group', width: 20 },
    { header: 'Hari', key: 'day', width: 14 },
    { header: 'Mata Pelajaran', key: 'subject', width: 30 },
    { header: 'Guru Pengampu', key: 'teacher', width: 28 },
    { header: 'Jam Mulai', key: 'start_time', width: 14 },
    { header: 'Jam Selesai', key: 'end_time', width: 14 },
    { header: 'Ruangan', key: 'room', width: 20 },
    { header: 'Catatan', key: 'notes', width: 25 },
  ]

  // Header Styling
  const headerRow = ws.getRow(1)
  headerRow.height = 28
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E3A8A' }, // Blue 900
    }
    cell.font = {
      name: 'Calibri',
      size: 11,
      bold: true,
      color: { argb: 'FFFFFFFF' },
    }
    cell.alignment = { vertical: 'middle', horizontal: 'center' }
  })

  // Sample Rows
  const sampleData = [
    {
      no: 1,
      class_group: classGroups[0] || 'XI PPLG 1',
      day: 'Senin',
      subject: subjects[0] || 'Pemrograman Web & PBO',
      teacher: teachers[0] || 'Rian Hidayat, S.Kom., M.T.',
      start_time: '07:15',
      end_time: '08:45',
      room: 'Lab Komputer 1',
      notes: 'Bawa laptop praktikum',
    },
    {
      no: 2,
      class_group: classGroups[0] || 'XI PPLG 1',
      day: 'Senin',
      subject: subjects[1] || subjects[0] || 'Basis Data Relasional',
      teacher: teachers[1] || teachers[0] || 'Guru Pengampu',
      start_time: '08:45',
      end_time: '10:15',
      room: 'Lab Komputer 1',
      notes: '',
    },
    {
      no: 3,
      class_group: classGroups[0] || 'XI PPLG 1',
      day: 'Selasa',
      subject: subjects[2] || subjects[0] || 'Bahasa Inggris Kejuruan',
      teacher: teachers[2] || teachers[0] || 'Guru Pengampu',
      start_time: '07:15',
      end_time: '08:45',
      room: 'R. Teori 1',
      notes: '',
    },
  ]

  sampleData.forEach((row) => {
    const r = ws.addRow(row)
    r.height = 22
    r.alignment = { vertical: 'middle' }
    r.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' }
    r.getCell(3).alignment = { vertical: 'middle', horizontal: 'center' }
    r.getCell(6).alignment = { vertical: 'middle', horizontal: 'center' }
    r.getCell(7).alignment = { vertical: 'middle', horizontal: 'center' }
  })

  // Pasang Data Validation (Dropdowns) untuk 200 baris ke depan
  const maxRows = 200
  for (let r = 2; r <= maxRows; r++) {
    // Dropdown Rombel (Kolom B)
    if (classGroups.length > 0) {
      ws.getCell(`B${r}`).dataValidation = {
        type: 'list',
        allowBlank: true,
        formulae: [`Referensi!$B$1:$B$${classGroups.length}`],
        showErrorMessage: false,
      }
    }

    // Dropdown Hari (Kolom C)
    ws.getCell(`C${r}`).dataValidation = {
      type: 'list',
      allowBlank: true,
      formulae: [`Referensi!$A$1:$A$${days.length}`],
      showErrorMessage: false,
    }

    // Dropdown Mata Pelajaran (Kolom D)
    if (subjects.length > 0) {
      ws.getCell(`D${r}`).dataValidation = {
        type: 'list',
        allowBlank: true,
        formulae: [`Referensi!$C$1:$C$${subjects.length}`],
        showErrorMessage: false,
      }
    }

    // Dropdown Guru (Kolom E)
    if (teachers.length > 0) {
      ws.getCell(`E${r}`).dataValidation = {
        type: 'list',
        allowBlank: true,
        formulae: [`Referensi!$D$1:$D$${teachers.length}`],
        showErrorMessage: false,
      }
    }
  }

  // Generate buffer and trigger browser download
  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `Template_Jadwal_Pelajaran_appleEdu.xlsx`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
