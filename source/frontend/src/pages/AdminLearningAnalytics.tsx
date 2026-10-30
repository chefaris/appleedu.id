import { useEffect, useMemo, useState } from 'react'
import { AlertTriangle, ArrowDown, ArrowRight, BarChart3, BookOpenCheck, CheckCircle2, GraduationCap, UsersRound } from 'lucide-react'
import { Link } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { Badge, Button, Card, Progress } from '@/components/ui'
import { gradeApi, type AdminAnalytics } from '@/features/grades/api'

type ClassFilter = 'all' | 'published' | 'draft' | 'at-risk' | 'follow-up'

const fmt = (value: number | null | undefined) => value == null ? '—' : value.toFixed(1)

export default function AdminLearningAnalytics() {
  const [data, setData] = useState<AdminAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [classFilter, setClassFilter] = useState<ClassFilter>('all')
  const [expandedClassId, setExpandedClassId] = useState<number | null>(null)

  useEffect(() => {
    let active = true
    gradeApi.admin.overview()
      .then(response => { if (active) setData(response.data) })
      .catch(cause => { if (active) setError(cause instanceof Error ? cause.message : 'Gagal memuat laporan belajar.') })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const classes = useMemo(() => {
    if (!data) return []
    switch (classFilter) {
      case 'published':
        return data.classes.filter(item => item.grade_status === 'published')
      case 'draft':
        return data.classes.filter(item => item.grade_status !== 'published')
      case 'at-risk':
        return data.classes.filter(item => item.summary.at_risk > 0)
      case 'follow-up':
        return data.classes.filter(item => item.grade_status === 'published' && item.summary.pass_rate !== null && item.summary.pass_rate < 100)
      default:
        return data.classes
    }
  }, [data, classFilter])

  function showClasses(filter: ClassFilter) {
    setClassFilter(filter)
    window.setTimeout(() => document.getElementById('class-performance')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 0)
  }

  if (loading) return <AppShell title="Laporan"><Card className="h-64 animate-pulse" /></AppShell>
  if (!data) return <AppShell title="Laporan"><Card className="p-6"><p role="alert" className="text-sm text-red-700">{error || 'Data laporan belajar tidak tersedia.'}</p></Card></AppShell>

  return <AppShell title="Laporan Belajar Sekolah">
    <div className="mb-6">
      <p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-600">Laporan untuk admin</p>
      <h2 className="mt-2 text-2xl font-semibold tracking-tight">Bagaimana perkembangan belajar di sekolah?</h2>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
        Halaman ini merangkum nilai akhir yang sudah diterbitkan guru. Gunakan ringkasan untuk menemukan kelas yang perlu ditinjau, lalu buka rinciannya atau lanjutkan ke menu pemantauan.
      </p>
    </div>
    {error && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}

    <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
      <BarChart3 size={17} className="text-blue-600" />
      Ringkasan sekolah
    </div>
    <p className="mb-4 text-xs leading-5 text-slate-500">
      Tekan salah satu kotak untuk melihat kelas yang berkaitan. Rata-rata dan kelulusan dihitung dari nilai akhir yang sudah diterbitkan.
    </p>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      <Metric
        icon={<GraduationCap />}
        label="Kelas digital"
        value={String(data.summary.classrooms)}
        description="Semua kelas yang memiliki ruang belajar digital."
        onClick={() => showClasses('all')}
      />
      <Metric
        icon={<BookOpenCheck />}
        label="Nilai kelas diterbitkan"
        value={`${data.summary.published_gradebooks} dari ${data.summary.classrooms}`}
        description="Kelas dengan nilai akhir yang sudah dibagikan guru."
        onClick={() => showClasses('published')}
      />
      <Metric
        icon={<UsersRound />}
        label="Nilai siswa diterbitkan"
        value={String(data.summary.published_students)}
        description="Jumlah nilai akhir siswa yang tersedia untuk ditinjau."
        onClick={() => showClasses('published')}
      />
      <Metric
        icon={<BarChart3 />}
        label="Rata-rata nilai akhir"
        value={data.summary.school_average == null ? '—' : fmt(data.summary.school_average)}
        description="Rata-rata nilai akhir seluruh siswa dengan nilai terbit."
        onClick={() => showClasses('published')}
      />
      <Metric
        icon={<CheckCircle2 />}
        label="Tingkat kelulusan"
        value={data.summary.pass_rate == null ? '—' : `${fmt(data.summary.pass_rate)}%`}
        description="Persentase siswa bernilai lulus dari nilai yang diterbitkan."
        onClick={() => showClasses('follow-up')}
      />
      <Metric
        icon={<AlertTriangle />}
        label="Tanda risiko siswa"
        value={String(data.summary.at_risk)}
        description="Akumulasi siswa bertanda risiko di seluruh kelas; siswa yang sama bisa tercatat di lebih dari satu kelas."
        onClick={() => showClasses('at-risk')}
        attention
      />
    </div>

    <Card className="mt-5 border-blue-100 bg-blue-50/60 p-4">
      <div className="flex items-start gap-3">
        <div className="mt-0.5 rounded-lg bg-white p-2 text-blue-700"><ArrowDown size={16} /></div>
        <div>
          <p className="text-sm font-semibold text-slate-800">Cara menggunakan laporan ini</p>
          <p className="mt-1 text-xs leading-5 text-slate-600">
            Pilih ringkasan di atas untuk menyaring kelas. Tekan satu kelas untuk melihat jumlah siswa, nilai yang sudah terisi, tingkat kelulusan, dan siswa yang perlu perhatian. Lanjutkan ke monitoring pembelajaran untuk memeriksa materi, tugas, dan kuis yang disiapkan guru.
          </p>
        </div>
      </div>
    </Card>

    <Card id="class-performance" className="mt-5 scroll-mt-24 overflow-hidden p-0">
      <div className="flex flex-col gap-3 border-b border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h3 className="font-semibold">Rincian hasil per kelas</h3>
          <p className="mt-1 text-xs leading-5 text-slate-500">
            Rata-rata dan kelulusan berasal dari komponen nilai yang sudah dihitung guru. Buka baris kelas untuk memahami angkanya.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
          Tampilkan
          <select
            value={classFilter}
            onChange={event => setClassFilter(event.target.value as ClassFilter)}
            className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs"
            aria-label="Saring rincian kelas"
          >
            <option value="all">Semua kelas</option>
            <option value="published">Nilai diterbitkan</option>
            <option value="draft">Nilai belum diterbitkan</option>
            <option value="at-risk">Ada siswa perlu perhatian</option>
            <option value="follow-up">Ada siswa belum lulus</option>
          </select>
        </label>
      </div>
      {classes.length ? <div className="divide-y divide-slate-100">
        {classes.map(item => {
          const expanded = expandedClassId === item.id
          const riskPercentage = item.summary.students
            ? Math.min(100, (item.summary.at_risk / item.summary.students) * 100)
            : 0
          return <div key={item.id}>
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpandedClassId(expanded ? null : item.id)}
              className="grid w-full gap-4 px-5 py-5 text-left transition hover:bg-slate-50 md:grid-cols-[1.4fr_.8fr_.8fr_.9fr_auto] md:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={item.grade_status === 'published' ? 'green' : 'slate'}>
                    {item.grade_status === 'published' ? 'Nilai diterbitkan' : 'Nilai belum diterbitkan'}
                  </Badge>
                  <span className="text-xs text-slate-400">{item.class_group?.name ?? 'Kelas'}</span>
                </div>
                <p className="mt-2 font-semibold text-slate-900">{item.subject?.name || item.title}</p>
                <p className="mt-1 text-xs text-slate-500">Pengajar: {item.teacher?.name || 'Belum ditentukan'}</p>
              </div>
              <Cell label="Rata-rata nilai" value={fmt(item.summary.class_average)} />
              <Cell label="Siswa lulus" value={item.summary.pass_rate == null ? '—' : `${fmt(item.summary.pass_rate)}%`} />
              <div>
                <div className="mb-2 flex justify-between gap-2 text-xs">
                  <span className="text-slate-500">Perlu perhatian</span>
                  <span className={item.summary.at_risk ? 'font-semibold text-amber-700' : 'text-emerald-600'}>
                    {item.summary.at_risk} siswa
                  </span>
                </div>
                <Progress value={riskPercentage} />
              </div>
              <ArrowRight size={17} className={`text-slate-400 transition-transform ${expanded ? 'rotate-90' : ''}`} />
            </button>
            {expanded && <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-4">
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <Detail label="Jumlah siswa di kelas" value={`${item.summary.students} siswa`} />
                <Detail label="Nilai sudah terisi" value={`${item.summary.scored_students} siswa`} />
                <Detail label="Nilai belum lengkap" value={`${Math.max(0, item.summary.students - item.summary.scored_students)} siswa`} />
                <Detail label="Materi diterbitkan" value={`${item.summary.published_materials} materi`} />
              </div>
              <p className="mt-3 text-xs leading-5 text-slate-500">
                {item.grade_status === 'published'
                  ? 'Nilai akhir kelas sudah dibagikan. Persentase lulus dihitung berdasarkan hasil lulus pada gradebook.'
                  : 'Nilai akhir kelas belum dibagikan kepada siswa. Admin dapat menghubungi pengajar untuk meninjau progres sebelum publikasi.'}
                {item.summary.at_risk > 0 && ` Terdapat ${item.summary.at_risk} siswa yang ditandai perlu perhatian pada gradebook.`}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link to="/courses">
                  <Button variant="secondary" size="sm">Buka monitoring kelas</Button>
                </Link>
                <Link to="/attendance">
                  <Button variant="ghost" size="sm">Periksa kehadiran</Button>
                </Link>
              </div>
            </div>}
          </div>
        })}
      </div> : <div className="p-8 text-center">
        <p className="text-sm font-semibold text-slate-700">Tidak ada kelas pada pilihan ini</p>
        <p className="mt-1 text-xs text-slate-500">Coba pilihan lain atau periksa apakah nilai kelas sudah diterbitkan.</p>
      </div>}
    </Card>
  </AppShell>
}

function Metric({
  icon,
  label,
  value,
  description,
  onClick,
  attention = false,
}: {
  icon: React.ReactNode
  label: string
  value: string
  description: string
  onClick: () => void
  attention?: boolean
}) {
  return <button
    type="button"
    onClick={onClick}
    className={`rounded-2xl text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${attention ? 'text-amber-800' : 'text-slate-900'}`}
  >
    <Card className={`h-full p-4 transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md ${attention ? 'border-amber-200 bg-amber-50/60' : ''}`}>
      <div className="flex items-center justify-between">
        <span className={`[&>svg]:h-4 [&>svg]:w-4 ${attention ? 'text-amber-600' : 'text-blue-600'}`}>{icon}</span>
        <ArrowRight size={15} className="text-slate-400" />
      </div>
      <p className="mt-3 text-xs font-medium text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
      <p className="mt-2 min-h-10 text-[11px] leading-5 text-slate-500">{description}</p>
      <span className="mt-2 inline-block text-[11px] font-semibold text-blue-700">Lihat rincian</span>
    </Card>
  </button>
}

function Cell({ label, value }: { label: string; value: string }) {
  return <div><p className="text-[11px] text-slate-400">{label}</p><p className="mt-1 text-lg font-semibold">{value}</p></div>
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-3">
    <p className="text-[11px] text-slate-500">{label}</p>
    <p className="mt-1 text-sm font-semibold text-slate-800">{value}</p>
  </div>
}
