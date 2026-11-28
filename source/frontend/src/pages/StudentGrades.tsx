import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { ArrowRight, Award, BookOpenCheck, Clock3, LockKeyhole, Printer, ShieldAlert } from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import { Badge, Button, Card } from '@/components/ui'
import { gradeApi, type StudentGradeSummary } from '@/features/grades/api'
import StudentReportCardModal from '@/features/grades/StudentReportCardModal'

export default function StudentGrades() {
  const [items, setItems] = useState<StudentGradeSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [showReportCard, setShowReportCard] = useState(false)
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    gradeApi.student
      .list()
      .then((r) => {
        if (active) setItems(r.data)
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
  }, [])

  // Persetujuan Publikasi Rapor dari Sekolah
  const isApprovedBySchool = useMemo(() => {
    return items.some((i) => i.published && i.final_grade)
  }, [items])

  return (
    <AppShell title="Nilai & Rapor Siswa">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-[.16em] text-blue-600">
              Capaian Akademik
            </span>
            {isApprovedBySchool ? (
              <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                Rapor Resmi Dirilis
              </span>
            ) : (
              <span className="rounded-full bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                Menunggu Persetujuan Rapor
              </span>
            )}
          </div>
          <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-slate-900">
            Nilai & Rapor Hasil Belajar
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Pantau hasil tugas, kuis, progres materi, dan rapor resmi semester yang telah disetujui sekolah.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isApprovedBySchool ? (
            <Button
              onClick={() => setShowReportCard(true)}
              className="gap-2 bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-500/20"
            >
              <Printer size={16} />
              Cetak Rapor Siswa (PDF)
            </Button>
          ) : (
            <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-400">
              <LockKeyhole size={14} />
              Cetak Rapor Belum Dirilis
            </div>
          )}
        </div>
      </div>

      {!isApprovedBySchool && !loading && items.length > 0 && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900">
          <ShieldAlert size={18} className="text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Rapor Semester Sedang dalam Verifikasi Sekolah</p>
            <p className="mt-0.5 text-amber-800 leading-relaxed">
              Dokumen rapor hasil belajar semester saat ini sedang dalam proses verifikasi dan persetujuan akhir oleh Administrator Sekolah. Fitur cetak rapor resmi akan aktif secara otomatis setelah pihak sekolah merilis publikasi rapor.
            </p>
          </div>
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
            <Card key={item.id} className="p-5 sm:p-6 transition hover:border-slate-300">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone={item.published ? 'green' : 'slate'}>
                      {item.published ? 'Nilai final' : 'Dalam proses'}
                    </Badge>
                    <span className="text-xs text-slate-400">{item.class_group?.name}</span>
                  </div>
                  <h3 className="mt-3 text-lg font-bold text-slate-900">{item.subject?.name || item.title}</h3>
                  <p className="mt-0.5 text-xs text-slate-500">{item.title}</p>
                </div>
                <div
                  className={`grid h-12 w-12 place-items-center rounded-2xl ${
                    item.published ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20' : 'bg-slate-100 text-slate-500'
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
                <div className="mt-5 flex items-center gap-3 rounded-xl bg-slate-50 p-4 text-xs text-slate-500 border border-slate-100">
                  <LockKeyhole size={16} />
                  Nilai akhir belum dipublikasikan oleh sekolah. Progres pembelajaran tetap dapat dipantau.
                </div>
              )}

              <Button
                variant="secondary"
                className="mt-5 w-full justify-between text-xs font-semibold"
                onClick={() => navigate(`/grades/${item.id}`)}
              >
                Lihat rincian materi & tugas <ArrowRight size={14} />
              </Button>
            </Card>
          ))}

          {!error && !items.length && (
            <Card className="p-8 text-center text-sm text-slate-500">
              <BookOpenCheck className="mx-auto mb-3 text-slate-300" />
              Belum ada kelas yang memiliki data penilaian.
            </Card>
          )}
        </div>
      )}

      <StudentReportCardModal isOpen={showReportCard} onClose={() => setShowReportCard(false)} items={items} />
    </AppShell>
  )
}

function Score({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-slate-50 p-3 border border-slate-100">
      <p className="text-[10px] uppercase font-bold tracking-wider text-slate-400">{label}</p>
      <p className="mt-1 text-lg font-bold text-slate-900">{value}</p>
    </div>
  )
}
