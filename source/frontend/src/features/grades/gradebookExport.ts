import type { Gradebook } from './api'

export async function exportGradebookToExcel(gradebook: Gradebook): Promise<void> {
  const { Workbook } = await import('exceljs')
  const workbook = new Workbook()
  workbook.creator = 'appleEdu'
  workbook.created = new Date()

  const worksheet = workbook.addWorksheet('Nilai Siswa')
  worksheet.columns = [
    { header: 'No', key: 'number', width: 7 },
    { header: 'Nama Siswa', key: 'name', width: 30 },
    { header: 'Username', key: 'username', width: 24 },
    { header: 'Nilai Tugas', key: 'assignment', width: 14 },
    { header: 'Nilai Kuis', key: 'quiz', width: 14 },
    { header: 'Progres Materi (%)', key: 'progress', width: 20 },
    { header: 'Penyesuaian Nilai (Adj)', key: 'adjustment', width: 22 },
    { header: 'Nilai Akhir', key: 'final', width: 14 },
    { header: 'Predikat', key: 'letter', width: 12 },
    { header: 'Status', key: 'status', width: 16 },
    { header: 'Catatan Penyesuaian', key: 'note', width: 36 },
    { header: 'Perlu Perhatian', key: 'risk', width: 32 },
  ]

  const header = worksheet.getRow(1)
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } }
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } }
  header.alignment = { vertical: 'middle', horizontal: 'center' }
  header.height = 26

  gradebook.students.forEach((student, index) => {
    worksheet.addRow({
      number: index + 1,
      name: student.student.name,
      username: student.student.username,
      assignment: student.assignment_average,
      quiz: student.quiz_average,
      progress: student.material_progress,
      adjustment: student.adjustment,
      final: student.final_score,
      letter: student.letter_grade ?? '',
      status: student.final_score == null ? 'Belum dinilai' : student.passed ? 'Lulus' : 'Belum lulus',
      note: student.adjustment_note ?? '',
      risk: student.risk_flags.join(', '),
    })
  })

  worksheet.views = [{ state: 'frozen', ySplit: 1 }]
  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const safeName = (gradebook.classroom.subject?.name ?? gradebook.classroom.title).replace(/[^a-zA-Z0-9_-]/g, '_')
  link.href = url
  link.download = `Nilai_${safeName}.xlsx`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
