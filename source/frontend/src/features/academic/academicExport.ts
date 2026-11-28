import type { AcademicTab } from '@/pages/AdminAcademic'

export async function exportAcademicDataToExcel(tab: AcademicTab, title: string, rows: any[]) {
  const { Workbook } = await import('exceljs')
  const wb = new Workbook()
  wb.creator = 'appleEdu Academic Management'
  wb.created = new Date()

  const ws = wb.addWorksheet(title.slice(0, 30))

  let columns: Array<{ header: string; key: string; width: number }> = []
  let rowData: any[] = []

  if (tab === 'enrollments') {
    columns = [
      { header: 'id_siswa', key: 'id_siswa', width: 28 },
      { header: 'nama_siswa', key: 'nama_siswa', width: 26 },
      { header: 'nis', key: 'nis', width: 16 },
      { header: 'id_rombel', key: 'id_rombel', width: 24 },
      { header: 'tanggal_masuk', key: 'tanggal_masuk', width: 16 },
      { header: 'status', key: 'status', width: 16 },
    ]
    rowData = rows.map((r) => {
      const studentId = r.student?.id ?? r.student_id ?? ''
      const studentName = r.student?.name ?? ''
      const classId = r.class_group?.id ?? r.class_group_id ?? ''
      const className = r.class_group?.name ?? ''
      const dateStr = r.enrolled_at ? String(r.enrolled_at).split('T')[0] : '2026-07-13'

      return {
        id_siswa: studentId ? `${studentId} - ${studentName}` : '',
        nama_siswa: studentName,
        nis: r.student?.student_profile?.nis ?? r.student?.username ?? '',
        id_rombel: classId ? `${classId} - ${className}` : className,
        tanggal_masuk: dateStr,
        status: r.status ?? 'active',
      }
    })
  } else if (tab === 'students') {
    columns = [
      { header: 'nama', key: 'nama', width: 26 },
      { header: 'username', key: 'username', width: 18 },
      { header: 'email', key: 'email', width: 26 },
      { header: 'nis', key: 'nis', width: 16 },
      { header: 'nisn', key: 'nisn', width: 18 },
      { header: 'jenis_kelamin', key: 'jenis_kelamin', width: 14 },
      { header: 'telepon', key: 'telepon', width: 18 },
      { header: 'nama_orang_tua', key: 'nama_orang_tua', width: 24 },
      { header: 'telepon_orang_tua', key: 'telepon_orang_tua', width: 20 },
      { header: 'status', key: 'status', width: 14 },
    ]
    rowData = rows.map((r) => ({
      nama: r.name,
      username: r.username,
      email: r.email,
      nis: r.student_profile?.nis ?? r.username ?? '',
      nisn: r.student_profile?.nisn ?? '',
      jenis_kelamin: r.student_profile?.gender ?? 'L',
      telepon: r.student_profile?.phone ?? '',
      nama_orang_tua: r.student_profile?.parent_name ?? '',
      telepon_orang_tua: r.student_profile?.parent_phone ?? '',
      status: r.status ?? 'active',
    }))
  } else if (tab === 'teachers') {
    columns = [
      { header: 'nama', key: 'nama', width: 26 },
      { header: 'username', key: 'username', width: 18 },
      { header: 'email', key: 'email', width: 26 },
      { header: 'nip', key: 'nip', width: 22 },
      { header: 'telepon', key: 'telepon', width: 18 },
      { header: 'keahlian', key: 'keahlian', width: 24 },
      { header: 'status', key: 'status', width: 14 },
    ]
    rowData = rows.map((r) => ({
      nama: r.name,
      username: r.username,
      email: r.email,
      nip: r.teacher_profile?.employee_no ?? '',
      telepon: r.teacher_profile?.phone ?? '',
      keahlian: r.teacher_profile?.expertise ?? '',
      status: r.status ?? 'active',
    }))
  } else if (tab === 'classes') {
    columns = [
      { header: 'nama_rombel', key: 'nama_rombel', width: 20 },
      { header: 'tingkat', key: 'tingkat', width: 12 },
      { header: 'jurusan', key: 'jurusan', width: 20 },
      { header: 'wali_kelas', key: 'wali_kelas', width: 24 },
      { header: 'kapasitas', key: 'kapasitas', width: 14 },
      { header: 'status', key: 'status', width: 14 },
    ]
    rowData = rows.map((r) => ({
      nama_rombel: r.name,
      tingkat: r.grade_level,
      jurusan: r.major?.name ?? r.major?.code ?? 'Umum',
      wali_kelas: r.homeroom_teacher?.name ?? 'Belum ditentukan',
      kapasitas: r.capacity ?? 36,
      status: r.is_active ? 'Aktif' : 'Nonaktif',
    }))
  } else if (tab === 'subjects') {
    columns = [
      { header: 'kode', key: 'kode', width: 14 },
      { header: 'nama', key: 'nama', width: 28 },
      { header: 'kategori', key: 'kategori', width: 18 },
      { header: 'status', key: 'status', width: 14 },
    ]
    rowData = rows.map((r) => ({
      kode: r.code,
      nama: r.name,
      kategori: r.category ?? 'kejuruan',
      status: r.is_active ? 'Aktif' : 'Nonaktif',
    }))
  } else {
    // Default fallback
    columns = [
      { header: 'Kode / Identitas', key: 'identity', width: 20 },
      { header: 'Nama', key: 'name', width: 28 },
      { header: 'Status', key: 'status', width: 16 },
    ]
    rowData = rows.map((r) => ({
      identity: r.code || r.name || `#${r.id}`,
      name: r.name || '—',
      status: r.is_active || r.status === 'active' ? 'Aktif' : 'Nonaktif',
    }))
  }

  ws.columns = columns

  // Header style: dark blue / slate header
  const headerRow = ws.getRow(1)
  headerRow.height = 24
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF1E293B' }, // slate-800
    }
    cell.font = {
      bold: true,
      color: { argb: 'FFFFFFFF' },
      size: 10,
    }
    cell.alignment = {
      vertical: 'middle',
      horizontal: 'left',
    }
  })

  // Add data rows
  rowData.forEach((item) => {
    const row = ws.addRow(item)
    row.height = 20
    row.eachCell((cell) => {
      cell.font = { size: 10 }
      cell.alignment = { vertical: 'middle' }
      cell.border = {
        bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
        right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      }
    })
  })

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `appleEdu-${tab}-${new Date().toISOString().slice(0, 10)}.xlsx`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
