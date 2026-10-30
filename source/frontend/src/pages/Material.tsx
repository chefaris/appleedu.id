import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, CheckCircle2, ChevronLeft, ChevronRight, Download, ExternalLink, FileText, Link2, PlayCircle } from 'lucide-react'
import { Link, useParams } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { Badge, Button, Card, Progress } from '@/components/ui'
import { classroomApi, type LearningMaterial, type MaterialProgress } from '@/features/classroom/api'

type Payload={material:LearningMaterial&{section?:{id:number;title:string;classroom?:{id:number;title:string}}};progress:MaterialProgress|null;navigation:{previous:{id:number;title:string}|null;next:{id:number;title:string}|null}}

export default function Material() {
  const { courseId, materialId } = useParams()
  const cid = Number(courseId)
  const mid = Number(materialId)
  const [data, setData] = useState<Payload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  async function load() {
    setLoading(true)
    try {
      const r = await classroomApi.student.material(mid)
      setData(r.data)
      if (!r.data.progress) await classroomApi.student.progress(mid, { progress_percent: 5 })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat materi.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [mid])

  async function complete() {
    setSaving(true)
    try {
      await classroomApi.student.progress(mid, { completed: true })
      await load()
    } finally {
      setSaving(false)
    }
  }

  const source = useMemo(() => data?.material.file_url || data?.material.external_url || '', [data])

  if (loading)
    return (
      <AppShell title="Materi Pembelajaran">
        <Card className="h-64 animate-pulse bg-slate-100" />
      </AppShell>
    )

  if (!data)
    return (
      <AppShell title="Materi Pembelajaran">
        <Card className="p-6 text-sm text-red-700">{error || 'Materi tidak ditemukan.'}</Card>
      </AppShell>
    )

  const { material, progress, navigation } = data
  const percent = progress?.progress_percent ?? 5

  return (
    <AppShell title="Materi Pembelajaran">
      <div className="mb-5 flex items-center justify-between gap-4">
        <Link to={`/courses/${cid}`} className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-900">
          <ArrowLeft size={14} />
          Kembali ke kelas
        </Link>
        {source && (
          <a href={source} target="_blank" rel="noopener">
            <Button variant="secondary" size="sm">
              Buka sumber
              <ExternalLink size={14} />
            </Button>
          </a>
        )}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-5">
          <MaterialViewer material={material} source={source} />

          <Card className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="blue">{material.type}</Badge>
              {material.duration_minutes && <span className="text-xs text-slate-400">± {material.duration_minutes} menit</span>}
            </div>
            <h2 className="mt-4 text-2xl font-semibold tracking-[-.03em]">{material.title}</h2>
            {material.summary && <p className="mt-3 text-sm leading-7 text-slate-600">{material.summary}</p>}
            {material.content && (
              <div className="mt-6 whitespace-pre-line rounded-2xl bg-slate-50 p-5 text-sm leading-7 text-slate-700">{material.content}</div>
            )}
          </Card>

          <div className="flex items-center justify-between gap-3">
            {navigation.previous ? (
              <Link to={`/courses/${cid}/materials/${navigation.previous.id}`}>
                <Button variant="secondary">
                  <ChevronLeft size={16} />
                  Sebelumnya
                </Button>
              </Link>
            ) : (
              <span />
            )}
            {navigation.next ? (
              <Link to={`/courses/${cid}/materials/${navigation.next.id}`}>
                <Button>
                  Selanjutnya
                  <ChevronRight size={16} />
                </Button>
              </Link>
            ) : (
              <Link to={`/courses/${cid}`}>
                <Button>Kembali ke kelas</Button>
              </Link>
            )}
          </div>
        </div>

        <aside className="space-y-5">
          <Card className="p-5">
            <p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Progress materi</p>
            <div className="mt-4 flex items-end justify-between">
              <div>
                <b className="text-3xl">{percent}%</b>
                <p className="mt-1 text-xs text-slate-400">{progress?.status === 'completed' ? 'Selesai' : 'Sedang dipelajari'}</p>
              </div>
              {progress?.status === 'completed' && <CheckCircle2 size={24} className="text-emerald-600" />}
            </div>
            <Progress value={percent} className="mt-4 h-2" />
            <Button
              className="mt-4 w-full"
              variant={progress?.status === 'completed' ? 'secondary' : 'primary'}
              disabled={saving || progress?.status === 'completed'}
              onClick={complete}
            >
              {progress?.status === 'completed' ? (
                <>
                  <CheckCircle2 size={16} />
                  Materi selesai
                </>
              ) : saving ? (
                'Menyimpan...'
              ) : (
                <>
                  <CheckCircle2 size={16} />
                  Tandai selesai
                </>
              )}
            </Button>
          </Card>

          <Card className="p-5">
            <p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Learning tip</p>
            <p className="mt-3 text-xs leading-6 text-slate-500">
              Buka sumber materi, catat poin penting, lalu tandai selesai setelah benar-benar memahami isi pembelajaran.
            </p>
          </Card>
        </aside>
      </div>
    </AppShell>
  )
}

function MaterialViewer({ material, source }: { material: LearningMaterial; source: string }) {
  const [downloading, setDownloading] = useState(false)

  async function handleDownloadFile() {
    if (!source) return
    setDownloading(true)
    try {
      const res = await fetch(source, {
        credentials: 'include',
      })
      if (!res.ok) {
        throw new Error('Gagal mengunduh file.')
      }
      const blob = await res.blob()
      const blobUrl = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = blobUrl
      a.download = material.original_name || material.title || 'Materi.pdf'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setTimeout(() => URL.revokeObjectURL(blobUrl), 1000)
    } catch {
      window.open(source, '_blank', 'noopener')
    } finally {
      setDownloading(false)
    }
  }

  if (material.type === 'video') {
    const embed = youtubeEmbed(source)
    return (
      <Card className="overflow-hidden p-0">
        <div className="aspect-video bg-[#0B1730]">
          {embed ? (
            <iframe
              className="h-full w-full"
              src={embed}
              title={material.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          ) : source ? (
            <video className="h-full w-full" controls src={source} />
          ) : (
            <div className="grid h-full place-items-center text-white">
              <PlayCircle size={48} />
            </div>
          )}
        </div>
      </Card>
    )
  }

  if (material.type === 'pdf' && source) {
    return (
      <Card className="overflow-hidden p-0">
        <iframe src={source} title={material.title} className="h-[70vh] min-h-[520px] w-full bg-white" />
      </Card>
    )
  }

  if (material.type === 'link') {
    return (
      <Card className="p-8 text-center">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-blue-700">
          <Link2 size={24} />
        </div>
        <h3 className="mt-4 text-lg font-semibold">Materi berbasis tautan</h3>
        <p className="mt-2 text-sm text-slate-500">Buka sumber eksternal untuk mempelajari materi ini.</p>
        {source && (
          <a href={source} target="_blank" rel="noopener">
            <Button className="mt-5">
              Buka materi
              <ExternalLink size={15} />
            </Button>
          </a>
        )}
      </Card>
    )
  }

  if ((material.type === 'file' || material.type === 'pdf') && source) {
    return (
      <Card className="p-8 text-center">
        <FileText size={36} className="mx-auto text-blue-600" />
        <h3 className="mt-4 font-semibold">{material.original_name || material.title}</h3>
        <Button className="mt-5 gap-2" onClick={handleDownloadFile} disabled={downloading}>
          <Download size={15} />
          {downloading ? 'Mengunduh file...' : 'Buka / Download'}
        </Button>
      </Card>
    )
  }

  return null
}

function youtubeEmbed(url: string) {
  try {
    const u = new URL(url)
    if (u.hostname.includes('youtu.be')) return `https://www.youtube.com/embed/${u.pathname.slice(1)}`
    if (u.hostname.includes('youtube.com')) {
      const v = u.searchParams.get('v')
      return v ? `https://www.youtube.com/embed/${v}` : url.includes('/embed/') ? url : ''
    }
  } catch {}
  return ''
}
