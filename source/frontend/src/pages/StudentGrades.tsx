import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRight, Award, BookOpenCheck, Calendar, Clock3, History, LockKeyhole } from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import { Badge, Button, Card } from '@/components/ui'
import { gradeApi, type StudentGradeSummary } from '@/features/grades/api'

type AcademicYearOption = {
  id: number
  name: string
  is_active: boolean
}

export default function StudentGrades() {
  const [items, setItems] = useState<StudentGradeSummary[]>([])
  const [academicYears, setAcademicYears] = useState<AcademicYearOption[]>([])
  const [selectedYearId, setSelectedYearId] = useState<number | undefined>(undefined)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    gradeApi.student
      .list(selectedYearId)
      .then((r) => {
        if (!active) return
        setItems(r.data || [])
        if (r.meta?.academic_years) {
          setAcademicYears(r.meta.academic_years)
          if (selectedYearId === undefined && r.meta.active_academic_year_id) {
            setSelectedYearId(r.meta.active_academic_year_id)
          }
        }
      })
      .catch((e) => {
        if (active) setError(e instanceof Error ? e.message : 'Gagal memuat nilai.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [selectedYearId])

  const selectedYear = academicYears.find((y) => y.id === selectedYearId)

  return (
    <AppShell title="Nilai">
      <div className="mb-7 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[.16em] text-blue-600">Learning record</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight">Nilai & capaian belajar</h2>
          <p className="mt-1 text-sm text-slate-500">
            Pantau hasil tugas, quiz, progres materi, dan nilai akhir rapor yang sudah dipublikasikan guru.
          </p>
        </div>

        {/* Academic Year Selector */}
        {academicYears.length > 0 && (
          <div className="flex items-center gap-2 self-start md:self-auto bg-white p-2 rounded-2xl border border-slate-200 shadow-xs">
            <Calendar className="w-4 h-4 text-slate-400 ml-1" />
            <span className="text-xs font-semibold text-slate-600">Tahun Ajaran:</span>
            <select
              value={selectedYearId ?? ''}
              onChange={(e) => setSelectedYearId(e.target.value ? Number(e.target.value) : undefined)}
              className="text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 rounded-xl px-3 py-1.5 focus:outline-hidden"
            >
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name} {y.is_active ? '(Aktif)' : '(Arsip Riwayat)'}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {selectedYear && !selectedYear.is_active && (
        <div className="mb-5 flex items-center gap-2.5 rounded-xl border border-blue-200 bg-blue-50/80 px-4 py-3 text-xs text-blue-800">
          <History className="w-4 h-4 shrink-0 text-blue-600" />
          <span>
            Menampilkan <strong>arsip riwayat nilai</strong> pada Tahun Ajaran <strong>{selectedYear.name}</strong>.
          </span>
        </div>
      )}

      {error && (
        <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <Card className="h-52 animate-pulse" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {items.map((item) => (
            <Card key={item.id} className="p-5 sm:p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone={item.published ? 'green' : 'slate'}>
                      {item.published ? 'Nilai final' : 'Dalam proses'}
                    </Badge>
                    <span className="text-xs text-slate-400">{item.class_group?.name}</span>
                  </div>
                  <h3 className="mt-3 text-lg font-semibold">{item.subject?.name || item.title}</h3>
                  <p className="mt-1 text-xs text-slate-500">{item.title}</p>
                </div>
                <div
                  className={`grid h-12 w-12 place-items-center rounded-2xl ${
                    item.published ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {item.published ? <Award size={21} /> : <Clock3 size={20} />}
                </div>
              </div>

              {item.final_grade ? (
                <div className="mt-5 grid grid-cols-3 gap-2">
                  <Score label="Nilai akhir" value={item.final_grade.final_score.toFixed(1)} />
                  <Score label="Predikat" value={item.final_grade.letter_grade} />
                  <Score label="Status" value={item.final_grade.result_status === 'passed' ? 'Lulus' : 'Belum'} />
                </div>
              ) : (
                <div className="mt-5 flex items-center gap-3 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
                  <LockKeyhole size={18} />
                  Nilai akhir belum dipublikasikan. Progres komponen tetap dapat dilihat.
                </div>
              )}

              <Button
                variant="secondary"
                className="mt-5 w-full justify-between"
                onClick={() => navigate(`/grades/${item.id}`)}
              >
                Lihat rincian <ArrowRight size={16} />
              </Button>
            </Card>
          ))}
          {!error && !items.length && (
            <Card className="p-8 text-center text-sm text-slate-500 lg:col-span-2">
              <BookOpenCheck className="mx-auto mb-3 text-slate-300 w-8 h-8" />
              Belum ada kelas yang memiliki data penilaian pada tahun ajaran ini.
            </Card>
          )}
        </div>
      )}
    </AppShell>
  )
}

function Score({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3">
      <p className="text-[10px] text-slate-400">{label}</p>
      <p className="mt-1 text-lg font-semibold">{value}</p>
    </div>
  )
}
