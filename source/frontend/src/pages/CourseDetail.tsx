import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Clock3,
  ExternalLink,
  FileText,
  LockKeyhole,
  PlayCircle,
  Radio,
  Video,
} from 'lucide-react'
import { Link, useParams } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { Badge, Button, Card, Progress } from '@/components/ui'
import { classroomApi, type Classroom, type LearningMaterial } from '@/features/classroom/api'

export default function CourseDetail() {
  const { id } = useParams()
  const courseId = Number(id)
  const [course, setCourse] = useState<Classroom | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    classroomApi.student
      .get(courseId)
      .then((r) => setCourse(r.data))
      .catch((e) => setError(e instanceof Error ? e.message : 'Gagal memuat kelas.'))
      .finally(() => setLoading(false))
  }, [courseId])

  const nextMaterial = useMemo(
    () =>
      course?.sections
        ?.flatMap((s) => s.materials)
        .find((m) => m.student_progress?.status !== 'completed'),
    [course]
  )

  if (loading)
    return (
      <AppShell title="Kelas">
        <Card className="h-64 animate-pulse bg-slate-100" />
      </AppShell>
    )

  if (!course)
    return (
      <AppShell title="Kelas">
        <Card className="p-6 text-sm text-red-700">{error || 'Kelas tidak ditemukan.'}</Card>
      </AppShell>
    )

  return (
    <AppShell title={course.title}>
      <div className="mb-5">
        <Link
          to="/courses"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft size={14} />
          Kembali ke kelas
        </Link>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          {/* Main Course Banner */}
          <Card className="overflow-hidden bg-[#0D1B36] p-0 text-white shadow-xl">
            <div className="p-6 sm:p-8 dashboard-grid">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Badge tone="blue" className="border-white/10 bg-white/10 text-blue-100">
                  {course.code}
                </Badge>

                {/* Live Meeting Pill in Banner */}
                {course.is_meeting_active && course.meeting_url && (
                  <span className="inline-flex items-center gap-2 rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-semibold text-emerald-300 ring-1 ring-emerald-400/40 animate-pulse">
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                    Tatap Muka Online Berlangsung
                  </span>
                )}
              </div>

              <h2 className="mt-4 text-3xl font-semibold tracking-[-.04em]">{course.title}</h2>
              <p className="mt-2 text-sm text-slate-300">
                {course.teaching_assignment?.teacher?.name} • {course.teaching_assignment?.class_group?.name}
              </p>
              <p className="mt-5 max-w-2xl text-sm leading-6 text-slate-300">{course.description}</p>

              {/* Fast Join Button inside Banner if Live */}
              {course.is_meeting_active && course.meeting_url && (
                <div className="mt-6 flex flex-wrap items-center gap-3 rounded-2xl border border-emerald-500/30 bg-emerald-950/40 p-4">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-500 text-slate-950 font-bold">
                    <Video size={20} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-white">Sesi Tatap Muka Virtual Sedang Aktif</p>
                    <p className="text-xs text-slate-300 truncate">
                      Guru pengampu telah membuka ruang tatap muka online untuk kelas ini.
                    </p>
                  </div>
                  <a
                    href={course.meeting_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition"
                  >
                    Gabung Sekarang
                    <ExternalLink size={14} />
                  </a>
                </div>
              )}

              <div className="mt-7 grid max-w-xl grid-cols-3 gap-3">
                <Metric value={`${course.progress_percent ?? 0}%`} label="Progress" />
                <Metric
                  value={`${course.completed_materials_count ?? 0}/${course.materials_count ?? 0}`}
                  label="Materi"
                />
                <Metric value={`${course.sections?.length ?? 0}`} label="Chapter" />
              </div>
            </div>
          </Card>

          {/* Course Outline & Materials */}
          <Card className="p-5">
            <p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Course outline</p>
            <h3 className="mt-1 text-lg font-semibold">Materi pembelajaran</h3>
            <div className="mt-5 space-y-4">
              {course.sections?.map((section) => (
                <div key={section.id} className="overflow-hidden rounded-2xl border border-slate-100">
                  <div className="bg-slate-50 px-4 py-3">
                    <p className="text-sm font-semibold text-slate-800">{section.title}</p>
                    {section.description && <p className="mt-1 text-xs text-slate-500">{section.description}</p>}
                  </div>
                  <div className="divide-y divide-slate-100">
                    {section.materials.map((m) => (
                      <MaterialRow key={m.id} courseId={course.id} material={m} />
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Sidebar */}
        <aside className="space-y-5">
          {/* Virtual Class Meeting Card (Sidebar) */}
          {course.meeting_url && (
            <Card className={`p-5 transition-all ${course.is_meeting_active ? 'border-emerald-300 bg-emerald-50/40 shadow-xs' : ''}`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className={`grid h-8 w-8 place-items-center rounded-xl ${course.is_meeting_active ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'}`}>
                    <Video size={16} />
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">Tatap Muka Virtual</h4>
                    <p className="text-[10px] text-slate-500 uppercase font-semibold">
                      {course.meeting_platform === 'google_meet'
                        ? 'Google Meet'
                        : course.meeting_platform === 'zoom'
                        ? 'Zoom Meeting'
                        : course.meeting_platform === 'teams'
                        ? 'Microsoft Teams'
                        : 'Jitsi Meet (Tatap Muka)'}
                    </p>
                  </div>
                </div>
                {course.is_meeting_active ? (
                  <span className="flex h-2.5 w-2.5 relative">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                  </span>
                ) : (
                  <span className="text-[10px] text-slate-400 font-medium">Standby</span>
                )}
              </div>

              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                {course.is_meeting_active
                  ? 'Guru sedang memimpin sesi tatap muka online. Klik untuk langsung bergabung.'
                  : 'Link tatap muka online untuk kelas digital ini.'}
              </p>

              <a
                href={course.meeting_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 block"
              >
                <Button
                  className={`w-full text-xs font-semibold gap-2 ${
                    course.is_meeting_active
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                >
                  <Video size={14} />
                  {course.is_meeting_active ? 'Masuk Tatap Muka' : 'Buka Ruang Meet'}
                  <ExternalLink size={12} />
                </Button>
              </a>
            </Card>
          )}

          {/* Progress Card */}
          <Card className="p-5">
            <p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Course progress</p>
            <div className="mt-4 flex items-end justify-between">
              <div>
                <b className="text-3xl">{course.progress_percent ?? 0}%</b>
                <p className="mt-1 text-xs text-slate-400">Selesai</p>
              </div>
              <CheckCircle2 className="text-emerald-600" size={24} />
            </div>
            <Progress value={course.progress_percent ?? 0} className="mt-4 h-2" />
          </Card>

          {/* Next Material Card */}
          {nextMaterial && (
            <Card className="p-5">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-blue-700">
                <PlayCircle size={20} />
              </div>
              <p className="mt-4 text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Lanjutkan belajar</p>
              <h3 className="mt-1 text-base font-semibold">{nextMaterial.title}</h3>
              <p className="mt-2 text-xs leading-5 text-slate-500">{nextMaterial.summary}</p>
              <Link to={`/courses/${course.id}/materials/${nextMaterial.id}`}>
                <Button className="mt-4 w-full">
                  Buka materi
                  <ChevronRight size={15} />
                </Button>
              </Link>
            </Card>
          )}

          <Card className="p-5">
            <div className="flex items-center gap-3">
              <Clock3 className="text-slate-500" size={18} />
              <div>
                <p className="text-sm font-semibold">Belajar sesuai ritme</p>
                <p className="mt-1 text-xs text-slate-500">Progress tersimpan otomatis di akunmu.</p>
              </div>
            </div>
          </Card>
        </aside>
      </div>
    </AppShell>
  )
}

function Metric({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/5 p-3">
      <b className="text-lg">{value}</b>
      <span className="mt-1 block text-[10px] text-slate-400">{label}</span>
    </div>
  )
}

function MaterialRow({ courseId, material }: { courseId: number; material: LearningMaterial }) {
  const complete = material.student_progress?.status === 'completed'
  return (
    <Link
      to={`/courses/${courseId}/materials/${material.id}`}
      className="grid grid-cols-[40px_1fr_auto] items-center gap-3 px-4 py-4 hover:bg-slate-50 transition-colors"
    >
      <div
        className={`grid h-9 w-9 place-items-center rounded-xl ${
          complete ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-blue-700'
        }`}
      >
        {complete ? (
          <CheckCircle2 size={17} />
        ) : material.type === 'video' ? (
          <PlayCircle size={17} />
        ) : material.type === 'pdf' || material.type === 'file' ? (
          <FileText size={17} />
        ) : (
          <ChevronRight size={17} />
        )}
      </div>
      <div>
        <p className="text-sm font-semibold text-slate-800">{material.title}</p>
        <p className="mt-1 text-[11px] text-slate-400">
          {material.type.toUpperCase()}
          {material.duration_minutes ? ` • ${material.duration_minutes} menit` : ''}
          {material.student_progress?.progress_percent ? ` • ${material.student_progress.progress_percent}%` : ''}
        </p>
      </div>
      {material.is_published ? (
        <ChevronRight size={16} className="text-slate-300" />
      ) : (
        <LockKeyhole size={16} className="text-slate-300" />
      )}
    </Link>
  )
}
