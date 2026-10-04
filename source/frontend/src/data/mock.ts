export type Course = {
  id: string
  title: string
  teacher: string
  progress: number
  code: string
  category: string
  next: string
  icon: 'camera' | 'design' | 'type' | 'book' | 'math'
}

export const courses: Course[] = [
  { id:'matematika', title:'Matematika', teacher:'Budi Santoso, S.Pd.', progress:72, code:'MTK • 01', category:'Mata Pelajaran Umum', next:'Konsep Dasar Matematika', icon:'math' },
  { id:'bahasa-indonesia', title:'Bahasa Indonesia', teacher:'Budi Santoso, S.Pd.', progress:54, code:'BIN • 02', category:'Mata Pelajaran Umum', next:'Membaca Kritis', icon:'book' },
  { id:'bahasa-inggris', title:'Bahasa Inggris', teacher:'Siti Aminah, M.Pd.', progress:86, code:'BIG • 03', category:'Mata Pelajaran Umum', next:'Daily Communication', icon:'book' },
  { id:'fisika', title:'Fisika', teacher:'Rizky Pratama, S.Kom.', progress:64, code:'FIS • 04', category:'Mata Pelajaran Umum', next:'Pengukuran dan Gerak', icon:'math' },
  { id:'biologi', title:'Biologi', teacher:'Budi Santoso, S.Pd.', progress:48, code:'BIO • 05', category:'Mata Pelajaran Umum', next:'Ekosistem', icon:'book' },
  { id:'kimia', title:'Kimia', teacher:'Siti Aminah, M.Pd.', progress:63, code:'KIM • 06', category:'Mata Pelajaran Umum', next:'Struktur Atom', icon:'book' },
  { id:'informatika', title:'Informatika', teacher:'Rizky Pratama, S.Kom.', progress:76, code:'INF • 07', category:'Kejuruan', next:'Algoritma Dasar', icon:'design' },
  { id:'pkn', title:'Pendidikan Kewarganegaraan', teacher:'Budi Santoso, S.Pd.', progress:58, code:'PKN • 08', category:'Mata Pelajaran Umum', next:'Hak dan Kewajiban', icon:'book' },
  { id:'sejarah', title:'Sejarah Indonesia', teacher:'Siti Aminah, M.Pd.', progress:69, code:'SEJ • 09', category:'Mata Pelajaran Umum', next:'Peristiwa Sejarah', icon:'book' },
  { id:'pplg', title:'Pengembangan Perangkat Lunak', teacher:'Rizky Pratama, S.Kom.', progress:82, code:'PPLG • 10', category:'Kejuruan', next:'Dasar Pemrograman', icon:'design' }
]

export const tasks = [
  { id:'poster', title:'Poster Kampanye Lingkungan', course:'Desain Komunikasi Visual', due:'12 Agu, 23.59', status:'Prioritas', progress:40 },
  { id:'exposure', title:'Foto Produk Manual Exposure', course:'Fotografi Digital', due:'14 Agu, 20.00', status:'Berjalan', progress:70 },
  { id:'grid', title:'Eksplorasi Grid Typography', course:'Tipografi Modern', due:'18 Agu, 23.59', status:'Baru', progress:10 }
]

export const notifications = [
  { id:1, type:'task', title:'Deadline besok', body:'Poster Kampanye Lingkungan harus dikumpulkan sebelum 23.59.', time:'12 menit lalu', unread:true },
  { id:2, type:'course', title:'Materi baru tersedia', body:'Chapter 05 — Komposisi & Framing sudah dibuka oleh guru.', time:'1 jam lalu', unread:true },
  { id:3, type:'grade', title:'Nilai diperbarui', body:'Nilai praktik Fotografi Digital sudah tersedia. Skor: 92.', time:'3 jam lalu', unread:false }
]

export const schedule = [
  { time:'07:00', title:'Fotografi Digital', meta:'Lab DKV', accent:'blue' },
  { time:'10:30', title:'Desain Komunikasi Visual', meta:'Ruang DKV 2', accent:'slate' },
  { time:'13:30', title:'Belajar mandiri', meta:'Pratama Kreatif Mandiri', accent:'slate' }
]
