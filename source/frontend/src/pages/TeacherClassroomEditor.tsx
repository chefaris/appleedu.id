import { useEffect, useMemo, useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  File,
  FileText,
  Link2,
  Pencil,
  PlayCircle,
  Plus,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react'
import { Link, useParams } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { Badge, Button, Card } from '@/components/ui'
import { classroomApi, type Classroom, type LearningMaterial } from '@/features/classroom/api'

const materialTypes = [
  ['text', 'Teks', FileText],
  ['video', 'Video', Video],
  ['pdf', 'PDF', File],
  ['link', 'Link', Link2],
  ['file', 'File', Upload],
] as const

function youtubeEmbed(url?: string | null) {
  if (!url) return ''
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

function formatBytes(bytes?: number | null) {
  if (!bytes) return ''
  if (bytes < 1024) return bytes + ' B'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
}

function SimpleMarkdown({ content }: { content: string }) {
  if (!content) return null

  const lines = content.split('\n')
  const elements: React.ReactNode[] = []
  let listItems: string[] = []
  let inCodeBlock = false
  let codeBlockLines: string[] = []

  function flushList() {
    if (listItems.length > 0) {
      elements.push(
        <ul key={`ul-${elements.length}`} className="my-2 space-y-1.5 list-disc list-inside text-slate-700">
          {listItems.map((item, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInline(item)}
            </li>
          ))}
        </ul>
      )
      listItems = []
    }
  }

  function flushCodeBlock() {
    if (codeBlockLines.length > 0) {
      elements.push(
        <pre
          key={`code-${elements.length}`}
          className="my-3 overflow-x-auto rounded-xl bg-slate-900 p-4 font-mono text-xs text-slate-100"
        >
          <code>{codeBlockLines.join('\n')}</code>
        </pre>
      )
      codeBlockLines = []
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    if (line.trim().startsWith('```')) {
      if (inCodeBlock) {
        flushCodeBlock()
        inCodeBlock = false
      } else {
        flushList()
        inCodeBlock = true
      }
      continue
    }

    if (inCodeBlock) {
      codeBlockLines.push(line)
      continue
    }

    const trimmed = line.trim()

    if (!trimmed) {
      flushList()
      continue
    }

    // Headings
    if (trimmed.startsWith('### ')) {
      flushList()
      elements.push(
        <h4 key={`h3-${i}`} className="mt-4 mb-1.5 text-sm font-bold text-slate-900">
          {renderInline(trimmed.slice(4))}
        </h4>
      )
      continue
    }

    if (trimmed.startsWith('## ')) {
      flushList()
      elements.push(
        <h3 key={`h2-${i}`} className="mt-5 mb-2 text-base font-bold text-slate-950 border-b border-slate-100 pb-1">
          {renderInline(trimmed.slice(3))}
        </h3>
      )
      continue
    }

    if (trimmed.startsWith('# ')) {
      flushList()
      elements.push(
        <h2 key={`h1-${i}`} className="mt-6 mb-2.5 text-lg font-bold text-slate-950">
          {renderInline(trimmed.slice(2))}
        </h2>
      )
      continue
    }

    // List items
    if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      listItems.push(trimmed.slice(2))
      continue
    }

    const matchNumbered = trimmed.match(/^\d+\.\s+(.*)$/)
    if (matchNumbered) {
      listItems.push(matchNumbered[1])
      continue
    }

    // Regular paragraph
    flushList()
    elements.push(
      <p key={`p-${i}`} className="my-2 text-xs sm:text-sm leading-relaxed text-slate-700">
        {renderInline(trimmed)}
      </p>
    )
  }

  flushList()
  flushCodeBlock()

  return <div className="space-y-1">{elements}</div>
}

function renderInline(text: string): React.ReactNode {
  const parts: React.ReactNode[] = []
  const regex = /(\*\*[^*]+\*\*|`[^`]+`)/g
  const tokens = text.split(regex)

  tokens.forEach((token, index) => {
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(
        <strong key={index} className="font-semibold text-slate-900">
          {token.slice(2, -2)}
        </strong>
      )
    } else if (token.startsWith('`') && token.endsWith('`')) {
      parts.push(
        <code
          key={index}
          className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[11px] font-medium text-blue-700"
        >
          {token.slice(1, -1)}
        </code>
      )
    } else if (token) {
      parts.push(token)
    }
  })

  return parts
}

export default function TeacherClassroomEditor() {
  const { id } = useParams()
  const classroomId = Number(id)
  const [course, setCourse] = useState<Classroom | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [addingSection, setAddingSection] = useState(false)
  const [sectionTitle, setSectionTitle] = useState('')
  const [materialSection, setMaterialSection] = useState<number | null>(null)

  // Material Viewer & Editor State
  const [viewingMaterial, setViewingMaterial] = useState<{
    material: LearningMaterial
    sectionTitle?: string
    sectionId: number
  } | null>(null)
  const [editingMaterial, setEditingMaterial] = useState<{
    material: LearningMaterial
    sectionId: number
  } | null>(null)

  // Virtual Meeting Modal
  const [meetingModalOpen, setMeetingModalOpen] = useState(false)
  const [meetingPlatform, setMeetingPlatform] = useState<string>('jitsi')
  const [meetingUrl, setMeetingUrl] = useState<string>('')
  const [isMeetingActive, setIsMeetingActive] = useState<boolean>(false)
  const [savingMeeting, setSavingMeeting] = useState(false)

  async function load() {
    setLoading(true)
    setError('')
    try {
      const r = await classroomApi.teacher.get(classroomId)
      setCourse(r.data)
      setMeetingPlatform(r.data.meeting_platform || 'jitsi')
      setMeetingUrl(r.data.meeting_url || '')
      setIsMeetingActive(Boolean(r.data.is_meeting_active))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal memuat kelas.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (classroomId) void load()
  }, [classroomId])

  async function toggleCourse() {
    if (!course) return
    try {
      await classroomApi.teacher.publish(course.id, course.status !== 'published')
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal mengubah status kelas.')
    }
  }

  async function addSection() {
    if (!sectionTitle.trim()) return
    await classroomApi.teacher.addSection(classroomId, { title: sectionTitle, is_published: true })
    setSectionTitle('')
    setAddingSection(false)
    await load()
  }

  async function deleteSection(sectionId: number) {
    if (!confirm('Hapus chapter dan seluruh materi di dalamnya?')) return
    await classroomApi.teacher.removeSection(sectionId)
    await load()
  }

  async function toggleMaterial(m: LearningMaterial) {
    await classroomApi.teacher.publishMaterial(m.id, !m.is_published)
    if (viewingMaterial && viewingMaterial.material.id === m.id) {
      setViewingMaterial({
        ...viewingMaterial,
        material: { ...viewingMaterial.material, is_published: !m.is_published },
      })
    }
    await load()
  }

  async function deleteMaterial(m: LearningMaterial) {
    if (!confirm(`Hapus materi “${m.title}”?`)) return
    if (viewingMaterial?.material.id === m.id) {
      setViewingMaterial(null)
    }
    await classroomApi.teacher.removeMaterial(m.id)
    await load()
  }

  // Handle Meeting Save
  async function saveMeeting(openImmediately = false) {
    if (!course) return
    setSavingMeeting(true)
    try {
      let finalUrl = meetingUrl.trim()
      if (!finalUrl && meetingPlatform === 'jitsi') {
        const cleanCode = (course.code || 'class' + course.id).replace(/[^a-zA-Z0-9]/g, '')
        finalUrl = `https://meet.jit.si/appleedu-live-${cleanCode}`
        setMeetingUrl(finalUrl)
      }

      const res = await classroomApi.teacher.toggleMeeting(course.id, {
        is_meeting_active: isMeetingActive,
        meeting_platform: meetingPlatform,
        meeting_url: finalUrl,
      })

      setCourse(res.data)
      setMeetingModalOpen(false)

      if (openImmediately && finalUrl) {
        window.open(finalUrl, '_blank')
      }
    } catch (e: any) {
      alert(e?.message || 'Gagal menyimpan pengaturan tatap muka.')
    } finally {
      setSavingMeeting(false)
    }
  }

  // Statistics calculation
  const stats = useMemo(() => {
    if (!course?.sections) {
      return { totalSections: 0, totalMaterials: 0, publishedMaterials: 0 }
    }
    const totalSections = course.sections.length
    let totalMaterials = 0
    let publishedMaterials = 0

    course.sections.forEach((sec) => {
      if (sec.materials) {
        totalMaterials += sec.materials.length
        publishedMaterials += sec.materials.filter((m) => m.is_published).length
      }
    })

    return { totalSections, totalMaterials, publishedMaterials }
  }, [course])

  // Flattened materials for sequential viewer navigation
  const allMaterials = useMemo(() => {
    if (!course?.sections) return []
    return course.sections.flatMap((s) =>
      (s.materials || []).map((m) => ({
        material: m,
        sectionTitle: s.title.startsWith('Bab') ? s.title : `Bab • ${s.title}`,
        sectionId: s.id,
      }))
    )
  }, [course])

  const currentViewIndex = useMemo(() => {
    if (!viewingMaterial) return -1
    return allMaterials.findIndex((item) => item.material.id === viewingMaterial.material.id)
  }, [allMaterials, viewingMaterial])

  const prevMaterial = currentViewIndex > 0 ? allMaterials[currentViewIndex - 1] : null
  const nextMaterial =
    currentViewIndex >= 0 && currentViewIndex < allMaterials.length - 1
      ? allMaterials[currentViewIndex + 1]
      : null

  if (loading)
    return (
      <AppShell title="Kelas Digital">
        <Card className="h-64 animate-pulse bg-slate-100" />
      </AppShell>
    )

  if (!course)
    return (
      <AppShell title="Kelas Digital">
        <Card className="p-6 text-sm text-red-700">{error || 'Kelas tidak ditemukan.'}</Card>
      </AppShell>
    )

  const isPublished = course.status === 'published'

  return (
    <AppShell title={course.title}>
      {/* Breadcrumb Navigation Ramping */}
      <div className="mb-2">
        <Link
          to="/teacher/classrooms"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 transition"
        >
          <ArrowLeft size={13} />
          <span>Kelas Digital</span>
          <span className="text-slate-300">/</span>
          <span className="text-slate-700">{course.title}</span>
        </Link>
      </div>

      {/* Header Halaman Utama (Ramping & Seragam Standar: text-xl sm:text-2xl font-bold) */}
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">
              {course.title}
            </h2>
            <Badge
              tone={isPublished ? 'green' : 'amber'}
              className="px-1.5 py-0 text-[10px] font-semibold"
            >
              {isPublished ? 'Published' : 'Draft'}
            </Badge>
            {course.is_meeting_active && (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
                Live Class Aktif
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {course.teaching_assignment?.class_group?.name || 'Rombel'} •{' '}
            {course.teaching_assignment?.semester?.name || 'Semester Ganjil'} •{' '}
            {course.description || 'Ruang pembelajaran interaktif kelas digital.'}
          </p>
        </div>

        {/* Action Buttons: 1 Baris Sejajar */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Tombol Tatap Muka Virtual */}
          <Button
            variant={course.is_meeting_active ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setMeetingModalOpen(true)}
            className={`h-8 gap-1.5 px-3 text-xs font-semibold ${
              course.is_meeting_active ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : ''
            }`}
          >
            <Video size={14} />
            <span>{course.is_meeting_active ? 'Tatap Muka Aktif' : 'Tatap Muka Virtual'}</span>
          </Button>

          {/* Tombol Publish / Tutup Kelas */}
          <Button
            variant={isPublished ? 'secondary' : 'primary'}
            size="sm"
            onClick={toggleCourse}
            className={`h-8 gap-1.5 px-3 text-xs font-semibold ${
              isPublished ? 'text-slate-700 hover:bg-slate-100' : 'shadow-xs'
            }`}
          >
            {isPublished ? (
              <>
                <EyeOff size={14} />
                <span>Tutup dari siswa</span>
              </>
            ) : (
              <>
                <Eye size={14} />
                <span>Publish kelas</span>
              </>
            )}
          </Button>
        </div>
      </div>

      {error && (
        <Card className="mb-4 border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </Card>
      )}

      {/* 4 Kartu Statistik Ringkasan Atas */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <StatCard
          icon={<BookOpen size={16} />}
          value={String(stats.totalSections)}
          label="Total Chapter"
          note="Struktur bab belajar"
        />
        <StatCard
          icon={<FileText size={16} />}
          value={String(stats.totalMaterials)}
          label="Total Materi"
          note="Bahan ajar kelas"
        />
        <StatCard
          icon={<CheckCircle2 size={16} />}
          value={String(stats.publishedMaterials)}
          label="Materi Terbit"
          note="Siap diakses siswa"
        />
        <StatCard
          icon={<Video size={16} />}
          value={isMeetingActive ? 'Live Online' : 'Siap Dimulai'}
          label="Tatap Muka"
          note={meetingPlatform === 'jitsi' ? 'Jitsi Meet (1-Klik)' : meetingPlatform}
          alertTone={isMeetingActive}
        />
      </div>

      {/* Chapters & Content Builder Header (Tanpa Tulisan Phase / Clutter) */}
      <div className="mt-6 mb-3 flex items-center justify-between gap-4 border-b border-slate-200/70 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-900">Chapter & Materi Pelajaran</h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Susun bab pembelajaran dan upload materi belajar (PDF, video, teks, atau tautan).
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => setAddingSection((v) => !v)}
          className="h-8 gap-1.5 px-3 text-xs font-semibold shadow-xs"
        >
          <Plus size={14} />
          <span>Tambah Chapter</span>
        </Button>
      </div>

      {/* Form Tambah Section / Chapter */}
      {addingSection && (
        <Card className="mb-4 p-3.5 shadow-xs border border-blue-200 bg-blue-50/20">
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <input
              value={sectionTitle}
              onChange={(e) => setSectionTitle(e.target.value)}
              className="h-9 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-800 focus:border-blue-500 focus:outline-hidden"
              placeholder="Contoh: Bab 03 • Pengenalan React Components & Hooks"
              autoFocus
            />
            <div className="flex items-center gap-1.5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setAddingSection(false)}
                className="h-9 px-3 text-xs"
              >
                Batal
              </Button>
              <Button
                size="sm"
                onClick={addSection}
                className="h-9 px-3 text-xs font-semibold"
              >
                Simpan Chapter
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Daftar Chapter & Materi */}
      <div className="space-y-3.5">
        {course.sections?.map((section, idx) => (
          <Card key={section.id} className="overflow-hidden p-0 border border-slate-200/90 shadow-2xs">
            {/* Header Bab / Chapter */}
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-4 py-3">
              <div className="flex items-center gap-2">
                <div className="grid h-7 w-7 place-items-center rounded-lg bg-blue-50 text-blue-700">
                  <BookOpen size={14} />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-xs font-bold text-slate-900">
                      {section.title.startsWith('Bab') ? section.title : `Bab ${idx + 1} • ${section.title}`}
                    </h4>
                    {section.is_published ? (
                      <Badge tone="green" className="px-1.5 py-0 text-[9px]">Visible</Badge>
                    ) : (
                      <Badge className="px-1.5 py-0 text-[9px]">Hidden</Badge>
                    )}
                  </div>
                  {section.description && (
                    <p className="mt-0.5 text-[11px] text-slate-500">{section.description}</p>
                  )}
                </div>
              </div>

              {/* Action Buttons Chapter */}
              <div className="flex items-center gap-1.5">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setMaterialSection(materialSection === section.id ? null : section.id)}
                  className="h-7 gap-1 px-2.5 text-[11px] font-semibold text-blue-700 hover:bg-blue-50"
                >
                  <Plus size={12} />
                  <span>Materi</span>
                </Button>
                <button
                  type="button"
                  onClick={() => deleteSection(section.id)}
                  className="rounded-lg p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 transition"
                  title="Hapus chapter"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            </div>

            {/* Inline Form Tambah Materi */}
            {materialSection === section.id && (
              <MaterialForm
                sectionId={section.id}
                onDone={async () => {
                  setMaterialSection(null)
                  await load()
                }}
                onCancel={() => setMaterialSection(null)}
              />
            )}

            {/* List Materi di Dalam Chapter (Interaktif, Bisa Dibuka & Diedit) */}
            <div className="divide-y divide-slate-100">
              {section.materials?.length ? (
                section.materials.map((m) => (
                  <div
                    key={m.id}
                    onClick={() =>
                      setViewingMaterial({
                        material: m,
                        sectionTitle: section.title.startsWith('Bab')
                          ? section.title
                          : `Bab ${idx + 1} • ${section.title}`,
                        sectionId: section.id,
                      })
                    }
                    className="group flex flex-col gap-2.5 px-4 py-2.5 transition-all hover:bg-blue-50/30 cursor-pointer sm:flex-row sm:items-center sm:justify-between border-l-2 border-transparent hover:border-blue-500"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="grid h-8.5 w-8.5 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-700 group-hover:bg-blue-100/80 transition-colors shadow-2xs">
                        {typeIcon(m.type)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="truncate text-xs font-bold text-slate-900 group-hover:text-blue-700 transition-colors">
                            {m.title}
                          </p>
                          <Badge
                            tone={m.is_published ? 'green' : 'slate'}
                            className="px-1.5 py-0 text-[8px]"
                          >
                            {m.is_published ? 'PUBLISHED' : 'DRAFT'}
                          </Badge>
                          <span className="rounded bg-slate-100 px-1 py-0.2 text-[8px] font-bold uppercase text-slate-500">
                            {m.type}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[10px] text-slate-400">
                          {m.summary || 'Belum ada ringkasan'}
                          {m.duration_minutes ? ` • ${m.duration_minutes} menit` : ''}
                        </p>
                      </div>
                    </div>

                    {/* Tombol Aksi Materi */}
                    <div
                      className="flex items-center gap-1.5 self-end sm:self-auto shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {/* Tombol Buka Materi Beraksen Biru Jelas */}
                      <button
                        type="button"
                        onClick={() =>
                          setViewingMaterial({
                            material: m,
                            sectionTitle: section.title.startsWith('Bab')
                              ? section.title
                              : `Bab ${idx + 1} • ${section.title}`,
                            sectionId: section.id,
                          })
                        }
                        className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg text-[10px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/80 transition shadow-2xs cursor-pointer"
                        title="Buka pratinjau materi"
                      >
                        <Eye size={12} />
                        <span>Buka</span>
                      </button>

                      {/* Tombol Edit Materi */}
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          setEditingMaterial({
                            material: m,
                            sectionId: section.id,
                          })
                        }
                        className="h-7 gap-1 px-2 text-[10px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                        title="Edit materi"
                      >
                        <Pencil size={11} />
                        <span>Edit</span>
                      </Button>

                      {/* Tombol Sembunyikan / Publish */}
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => toggleMaterial(m)}
                        className="h-7 gap-1 px-2 text-[10px] font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                        title={m.is_published ? 'Sembunyikan dari siswa' : 'Terbitkan materi'}
                      >
                        {m.is_published ? <EyeOff size={11} /> : <Eye size={11} />}
                        <span>{m.is_published ? 'Sembunyikan' : 'Publish'}</span>
                      </Button>

                      {/* Tombol Hapus */}
                      <button
                        type="button"
                        onClick={() => deleteMaterial(m)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 transition cursor-pointer"
                        title="Hapus materi"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="px-4 py-6 text-center text-xs text-slate-400">
                  Belum ada materi pada chapter ini. Klik <strong>+ Materi</strong> untuk menambahkan bahan ajar.
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>

      {!course.sections?.length && (
        <Card className="mt-4 border-dashed p-8 text-center shadow-none bg-slate-50/50">
          <BookOpen size={24} className="mx-auto text-slate-400" />
          <p className="mt-2 text-xs font-bold text-slate-700">Mulai dari chapter pertama</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Chapter membantu menyusun materi agar terstruktur dan mudah dipelajari siswa.
          </p>
          <Button
            size="sm"
            onClick={() => setAddingSection(true)}
            className="mt-3 h-8 text-xs font-semibold"
          >
            <Plus size={14} />
            <span>Tambah Chapter Pertama</span>
          </Button>
        </Card>
      )}

      {/* Modal Buka / Pratinjau Materi (Apple-Grade Material Viewer Modal) */}
      {viewingMaterial && (
        <MaterialViewerModal
          viewing={viewingMaterial}
          prev={prevMaterial}
          next={nextMaterial}
          totalCount={allMaterials.length}
          currentIndex={currentViewIndex}
          onSelect={(item) => setViewingMaterial(item)}
          onClose={() => setViewingMaterial(null)}
          onEdit={() => {
            setEditingMaterial({
              material: viewingMaterial.material,
              sectionId: viewingMaterial.sectionId,
            })
            setViewingMaterial(null)
          }}
          onTogglePublish={() => toggleMaterial(viewingMaterial.material)}
        />
      )}

      {/* Modal Edit Materi */}
      {editingMaterial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-xl rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
              <div className="flex items-center gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-xl bg-blue-100 text-blue-700">
                  <Pencil size={15} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Edit Materi Pelajaran</h3>
                  <p className="text-[11px] text-slate-500">Perbarui judul, tipe, deskripsi, atau file materi.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingMaterial(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <MaterialForm
              sectionId={editingMaterial.sectionId}
              initialData={editingMaterial.material}
              onDone={async () => {
                setEditingMaterial(null)
                await load()
              }}
              onCancel={() => setEditingMaterial(null)}
            />
          </div>
        </div>
      )}

      {/* Modal Pengaturan Tatap Muka Virtual */}
      {meetingModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
              <div className="flex items-center gap-2">
                <div className="grid h-8 w-8 place-items-center rounded-xl bg-blue-100 text-blue-700">
                  <Video size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Tatap Muka Virtual (Live Class)</h3>
                  <p className="text-[11px] text-slate-500">Integrasi video conference untuk pembelajaran langsung.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMeetingModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="p-5 space-y-3.5">
              {/* Platform Selector */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pilih Platform Video Conference
                </label>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[
                    ['jitsi', 'Jitsi Meet (1-Klik)'],
                    ['google_meet', 'Google Meet'],
                    ['zoom', 'Zoom'],
                    ['teams', 'MS Teams'],
                  ].map(([p, label]) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setMeetingPlatform(p)
                        if (p === 'jitsi') {
                          const cleanCode = (course.code || 'class' + course.id).replace(/[^a-zA-Z0-9]/g, '')
                          setMeetingUrl(`https://meet.jit.si/appleedu-live-${cleanCode}`)
                        }
                      }}
                      className={`rounded-xl border p-2 text-xs font-medium text-center transition-all cursor-pointer ${
                        meetingPlatform === p
                          ? 'border-blue-600 bg-blue-50 text-blue-700 font-bold shadow-2xs'
                          : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {/* URL Input */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Link Ruang Tatap Muka (URL)
                </label>
                <input
                  type="url"
                  placeholder="https://..."
                  value={meetingUrl}
                  onChange={(e) => setMeetingUrl(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:border-blue-500 focus:outline-hidden"
                />
                {meetingPlatform === 'jitsi' && (
                  <p className="mt-1 text-[10px] text-slate-500">
                    💡 <strong>Jitsi Meet</strong> siap pakai langsung tanpa login akun pihak ketiga. Siswa cukup klik tombol untuk bergabung.
                  </p>
                )}
              </div>

              {/* Meeting Active Toggle */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <label className="flex items-center justify-between cursor-pointer">
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">Siarkan Status Sesi Aktif</span>
                    <span className="text-[11px] text-slate-500">
                      Bila diaktifkan, indikator hijau live class dan tombol bergabung akan tampil di portal siswa.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={isMeetingActive}
                    onChange={(e) => setIsMeetingActive(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                </label>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100">
                <Button variant="secondary" size="sm" onClick={() => setMeetingModalOpen(false)}>
                  Batal
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={savingMeeting}
                  onClick={() => saveMeeting(false)}
                >
                  {savingMeeting ? 'Menyimpan...' : 'Simpan Pengaturan'}
                </Button>
                <Button
                  size="sm"
                  disabled={savingMeeting}
                  onClick={() => saveMeeting(true)}
                  className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5 font-semibold"
                >
                  <Video size={13} />
                  <span>Simpan & Buka Meeting</span>
                  <ExternalLink size={12} />
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  )
}

function StatCard({
  icon,
  value,
  label,
  note,
  alertTone,
}: {
  icon: React.ReactNode
  value: string
  label: string
  note: string
  alertTone?: boolean
}) {
  return (
    <Card className="flex items-center gap-2.5 p-3 shadow-2xs">
      <div
        className={`grid h-8.5 w-8.5 shrink-0 place-items-center rounded-xl shadow-2xs ${
          alertTone
            ? 'bg-emerald-50 text-emerald-600'
            : 'bg-blue-50 text-blue-600'
        }`}
      >
        {icon}
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-mono text-lg font-bold leading-none tracking-tight text-slate-900">
          {value}
        </p>
        <p className="mt-0.5 truncate text-xs font-semibold text-slate-700">{label}</p>
        <p className="mt-0.5 truncate text-[10px] text-slate-400">{note}</p>
      </div>
    </Card>
  )
}

function MaterialViewerModal({
  viewing,
  prev,
  next,
  totalCount,
  currentIndex,
  onSelect,
  onClose,
  onEdit,
  onTogglePublish,
}: {
  viewing: { material: LearningMaterial; sectionTitle?: string; sectionId: number }
  prev: { material: LearningMaterial; sectionTitle?: string; sectionId: number } | null
  next: { material: LearningMaterial; sectionTitle?: string; sectionId: number } | null
  totalCount: number
  currentIndex: number
  onSelect: (item: { material: LearningMaterial; sectionTitle?: string; sectionId: number }) => void
  onClose: () => void
  onEdit: () => void
  onTogglePublish: () => void
}) {
  const m = viewing.material
  const source = m.file_url || m.external_url || ''

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="flex h-full max-h-[90vh] w-full max-w-4xl flex-col rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
        {/* Modal Top Bar */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/80 px-5 py-3">
          <div className="min-w-0 pr-4">
            <p className="text-[11px] font-semibold text-blue-600 truncate">
              {viewing.sectionTitle || 'Materi Pelajaran'}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-0.5">
              <h3 className="text-base font-bold text-slate-900 truncate">{m.title}</h3>
              <Badge
                tone={m.is_published ? 'green' : 'amber'}
                className="px-1.5 py-0 text-[9px] font-semibold"
              >
                {m.is_published ? 'PUBLISHED' : 'DRAFT'}
              </Badge>
              <span className="rounded bg-slate-200 px-1.5 py-0.5 text-[9px] font-bold uppercase text-slate-700">
                {m.type}
              </span>
              {m.duration_minutes && (
                <span className="text-[11px] text-slate-500 font-medium">
                  ⏱ {m.duration_minutes} menit
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Batasan Ketat Tombol Aksi Sesuai Tipe Materi (Text & Video TIDAK membuka link luar) */}
            {m.type === 'link' && m.external_url && (
              <a href={m.external_url} target="_blank" rel="noreferrer">
                <Button variant="secondary" size="sm" className="h-8 gap-1.5 px-2.5 text-xs font-semibold text-blue-700 bg-blue-50/70 border-blue-200 hover:bg-blue-100">
                  <ExternalLink size={13} />
                  <span>Kunjungi Tautan</span>
                </Button>
              </a>
            )}

            {(m.type === 'file' || m.type === 'pdf') && (m.file_url || m.external_url) && (
              <a href={(m.file_url || m.external_url) ?? undefined} target="_blank" rel="noreferrer" download>
                <Button variant="secondary" size="sm" className="h-8 gap-1.5 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100">
                  <Download size={13} />
                  <span>Unduh {m.type === 'pdf' ? 'PDF' : 'File'}</span>
                </Button>
              </a>
            )}

            <Button
              variant="secondary"
              size="sm"
              onClick={onEdit}
              className="h-8 gap-1 px-2.5 text-xs font-semibold text-slate-700"
            >
              <Pencil size={13} />
              <span>Edit</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={onTogglePublish}
              className="h-8 gap-1 px-2.5 text-xs font-semibold text-slate-700"
            >
              {m.is_published ? <EyeOff size={13} /> : <Eye size={13} />}
              <span>{m.is_published ? 'Sembunyikan' : 'Publish'}</span>
            </Button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition cursor-pointer"
              title="Tutup pratinjau"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4">
          {/* Summary Callout */}
          {m.summary && (
            <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-3.5 text-xs text-slate-700">
              <p className="text-[10px] font-bold uppercase tracking-wider text-blue-700 mb-0.5">
                Ringkasan Materi
              </p>
              <p className="leading-relaxed">{m.summary}</p>
            </div>
          )}

          {/* Type-Specific Viewer Component */}
          {m.type === 'video' && (
            <div className="space-y-3">
              {youtubeEmbed(source) ? (
                <div className="overflow-hidden rounded-xl border border-slate-800 bg-black aspect-video shadow-md">
                  <iframe
                    className="h-full w-full"
                    src={youtubeEmbed(source)}
                    title={m.title}
                    allowFullScreen
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  />
                </div>
              ) : source ? (
                <div className="overflow-hidden rounded-xl border border-slate-800 bg-black aspect-video shadow-md">
                  <video className="h-full w-full" controls src={source} />
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-400">
                  <PlayCircle size={36} className="mx-auto mb-2 text-slate-300" />
                  <p className="text-xs">Tautan video belum disematkan pada materi ini.</p>
                </div>
              )}
            </div>
          )}

          {m.type === 'pdf' && (
            <div className="space-y-3">
              {source ? (
                <div className="overflow-hidden rounded-xl border border-slate-200 shadow-xs bg-slate-100">
                  <iframe
                    src={source}
                    title={m.title}
                    className="h-[60vh] min-h-[460px] w-full bg-white"
                  />
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-slate-400">
                  <FileText size={36} className="mx-auto mb-2 text-slate-300" />
                  <p className="text-xs">File dokumen PDF belum diunggah.</p>
                </div>
              )}
            </div>
          )}

          {m.type === 'text' && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 shadow-2xs">
              {m.content ? (
                <SimpleMarkdown content={m.content} />
              ) : (
                <div className="py-8 text-center text-slate-400">
                  <FileText size={32} className="mx-auto mb-2 text-slate-300" />
                  <p className="text-xs">Belum ada konten teks pada materi ini.</p>
                  <p className="text-[11px] text-slate-400 mt-1">
                    Klik tombol <strong>Edit</strong> di kanan atas untuk menambahkan catatan atau modul materi.
                  </p>
                </div>
              )}
            </div>
          )}

          {m.type === 'link' && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-8 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-100 text-blue-700 mb-3 shadow-2xs">
                <Link2 size={28} />
              </div>
              <h4 className="text-sm font-bold text-slate-900">Materi Berbasis Tautan Eksternal</h4>
              <p className="mt-1 text-xs text-slate-500 font-mono break-all max-w-lg mx-auto">
                {source || 'URL belum diatur'}
              </p>
              {source && (
                <a href={source} target="_blank" rel="noreferrer" className="inline-block mt-4">
                  <Button className="gap-2 text-xs font-semibold shadow-xs">
                    <ExternalLink size={14} />
                    <span>Kunjungi Tautan Materi</span>
                  </Button>
                </a>
              )}
            </div>
          )}

          {m.type === 'file' && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-8 text-center">
              <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-blue-100 text-blue-700 mb-3 shadow-2xs">
                <Upload size={28} />
              </div>
              <h4 className="text-sm font-bold text-slate-900">{m.original_name || m.title}</h4>
              <p className="mt-1 text-xs text-slate-500">
                {formatBytes(m.file_size)} {m.mime_type ? `• ${m.mime_type}` : ''}
              </p>
              {source && (
                <a href={source} target="_blank" rel="noreferrer" download className="inline-block mt-4">
                  <Button className="gap-2 text-xs font-semibold shadow-xs">
                    <Download size={14} />
                    <span>Download File ({formatBytes(m.file_size) || 'Unduh'})</span>
                  </Button>
                </a>
              )}
            </div>
          )}
        </div>

        {/* Modal Navigation Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-5 py-3">
          <Button
            variant="secondary"
            size="sm"
            disabled={!prev}
            onClick={() => prev && onSelect(prev)}
            className="h-8 gap-1.5 text-xs font-semibold"
          >
            <ChevronLeft size={14} />
            <span className="hidden sm:inline">Materi Sebelumnya</span>
            <span className="sm:hidden">Sebelumnya</span>
          </Button>

          <span className="text-xs font-semibold text-slate-500">
            Materi {currentIndex + 1} dari {totalCount}
          </span>

          <Button
            variant="secondary"
            size="sm"
            disabled={!next}
            onClick={() => next && onSelect(next)}
            className="h-8 gap-1.5 text-xs font-semibold"
          >
            <span className="hidden sm:inline">Materi Selanjutnya</span>
            <span className="sm:hidden">Selanjutnya</span>
            <ChevronRight size={14} />
          </Button>
        </div>
      </div>
    </div>
  )
}

function MaterialForm({
  sectionId,
  initialData,
  onDone,
  onCancel,
}: {
  sectionId: number
  initialData?: LearningMaterial | null
  onDone: () => void | Promise<void>
  onCancel?: () => void
}) {
  const [form, setForm] = useState({
    title: initialData?.title || '',
    type: initialData?.type || 'text',
    summary: initialData?.summary || '',
    content: initialData?.content || '',
    external_url: initialData?.external_url || '',
    duration_minutes: initialData?.duration_minutes || 10,
    is_published: initialData ? initialData.is_published : true,
  })
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  // Handle Type Change with strict field cleanup
  function handleTypeChange(newType: 'link' | 'text' | 'file' | 'video' | 'pdf') {
    setForm((v) => ({
      ...v,
      type: newType,
      // Clear fields that are strictly irrelevant to the new type
      content: newType === 'text' ? v.content : '',
      external_url: newType === 'link' || newType === 'video' || newType === 'pdf' ? v.external_url : '',
    }))
    if (newType === 'text' || newType === 'link') {
      setFile(null)
    }
  }

  async function save() {
    if (!form.title.trim()) return
    setSaving(true)
    setError('')
    try {
      // Clean and sanitize payload strictly according to material type
      const payload = {
        title: form.title.trim(),
        type: form.type,
        summary: form.summary.trim(),
        duration_minutes: form.duration_minutes,
        is_published: form.is_published,
        content: form.type === 'text' ? form.content : '',
        external_url:
          form.type === 'link' || form.type === 'video' || form.type === 'pdf'
            ? form.external_url.trim()
            : '',
        file: ['pdf', 'file', 'video'].includes(form.type) ? file : null,
      }

      await classroomApi.teacher.saveMaterial(sectionId, initialData?.id || null, payload)
      await onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan materi.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="border-b border-slate-100 bg-blue-50/20 p-4">
      <div className="grid gap-3 lg:grid-cols-2">
        <label>
          <span className="mb-1 block text-[11px] font-semibold text-slate-600">Judul materi</span>
          <input
            value={form.title}
            onChange={(e) => setForm((v) => ({ ...v, title: e.target.value }))}
            className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs focus:border-blue-500 focus:outline-hidden"
            placeholder="Contoh: Pengantar REST API"
            autoFocus={!initialData}
          />
        </label>
        <label>
          <span className="mb-1 block text-[11px] font-semibold text-slate-600">Tipe Materi</span>
          <select
            value={form.type}
            onChange={(e) => handleTypeChange(e.target.value as 'link' | 'text' | 'file' | 'video' | 'pdf')}
            className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 focus:border-blue-500 focus:outline-hidden"
          >
            {materialTypes.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>

        {/* Info Batasan Tipe Materi */}
        <div className="lg:col-span-2 rounded-xl bg-slate-100/90 px-3 py-2 text-[11px] text-slate-600 flex items-center gap-2">
          {form.type === 'text' && (
            <>
              <span className="font-bold text-blue-700">📝 Modul Teks:</span>
              <span>Dibaca langsung di kelas. Tautan keluar otomatis dinonaktifkan agar fokus belajar terjaga.</span>
            </>
          )}
          {form.type === 'video' && (
            <>
              <span className="font-bold text-blue-700">🎬 Video Kelas:</span>
              <span>Diputar langsung di pemutar video aplikasi tanpa membuka tab luar.</span>
            </>
          )}
          {form.type === 'pdf' && (
            <>
              <span className="font-bold text-blue-700">📄 Dokumen PDF:</span>
              <span>Modul atau slide praktikum dibuka lewat PDF viewer tersemat & tombol unduh.</span>
            </>
          )}
          {form.type === 'file' && (
            <>
              <span className="font-bold text-blue-700">📁 Berkas Lampiran:</span>
              <span>File arsip (ZIP, DOCX, dsb) untuk diunduh langsung siswa tanpa tautan luar.</span>
            </>
          )}
          {form.type === 'link' && (
            <>
              <span className="font-bold text-blue-700">🔗 Tautan Eksternal:</span>
              <span>Khusus rujukan website luar seperti dokumentasi resmi atau repositori.</span>
            </>
          )}
        </div>

        <label className="lg:col-span-2">
          <span className="mb-1 block text-[11px] font-semibold text-slate-600">Ringkasan</span>
          <input
            value={form.summary}
            onChange={(e) => setForm((v) => ({ ...v, summary: e.target.value }))}
            className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs focus:border-blue-500 focus:outline-hidden"
            placeholder="Keterangan singkat materi..."
          />
        </label>

        {/* 1. KHUSUS TIPE TEKS: Tampilkan textarea isi teks */}
        {form.type === 'text' && (
          <label className="lg:col-span-2">
            <span className="mb-1 block text-[11px] font-semibold text-slate-600">
              Isi Materi Teks (Mendukung Format Markdown: ## Judul, - List, **Tebal**, `Kode`)
            </span>
            <textarea
              rows={6}
              value={form.content}
              onChange={(e) => setForm((v) => ({ ...v, content: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs focus:border-blue-500 focus:outline-hidden leading-relaxed font-mono"
              placeholder="Tuliskan materi pelajaran, modul, atau instruksi langkah demi langkah di sini..."
            />
          </label>
        )}

        {/* 2. KHUSUS TIPE LINK & VIDEO: Input URL Eksternal / Video URL */}
        {(form.type === 'link' || form.type === 'video') && (
          <label className="lg:col-span-2">
            <span className="mb-1 block text-[11px] font-semibold text-slate-600">
              {form.type === 'video' ? 'URL Video (YouTube atau direct video link)' : 'URL Tautan Eksternal (Website / Dokumentasi Rujukan)'}
            </span>
            <input
              type="url"
              value={form.external_url}
              onChange={(e) => setForm((v) => ({ ...v, external_url: e.target.value }))}
              className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs focus:border-blue-500 focus:outline-hidden font-mono"
              placeholder={form.type === 'video' ? 'https://www.youtube.com/watch?v=...' : 'https://...'}
            />
          </label>
        )}

        {/* 3. KHUSUS TIPE PDF & FILE: Upload Berkas */}
        {(form.type === 'pdf' || form.type === 'file' || form.type === 'video') && (
          <label className="lg:col-span-2">
            <span className="mb-1 block text-[11px] font-semibold text-slate-600">
              {initialData?.original_name
                ? `Ganti file (Berkas aktif saat ini: ${initialData.original_name})`
                : form.type === 'pdf'
                ? 'Upload Berkas PDF (maks. 64 MB)'
                : form.type === 'video'
                ? 'Atau Upload Berkas Video MP4 (opsional, jika tidak pakai URL YouTube)'
                : 'Upload Berkas File (maks. 64 MB)'}
            </span>
            <input
              type="file"
              accept={form.type === 'pdf' ? '.pdf' : form.type === 'video' ? 'video/mp4,video/*' : undefined}
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full rounded-xl border border-slate-200 bg-white p-1.5 text-xs"
            />
          </label>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-1.5 text-xs text-slate-700 font-medium cursor-pointer">
          <input
            type="checkbox"
            checked={form.is_published}
            onChange={(e) => setForm((v) => ({ ...v, is_published: e.target.checked }))}
            className="rounded border-slate-300 text-blue-600"
          />
          <span>Publish langsung</span>
        </label>
        <label className="flex items-center gap-1.5 text-xs text-slate-700 font-medium">
          <span>Estimasi:</span>
          <input
            type="number"
            min={1}
            value={form.duration_minutes}
            onChange={(e) => setForm((v) => ({ ...v, duration_minutes: Number(e.target.value) }))}
            className="h-8 w-16 rounded-lg border border-slate-200 px-2 text-xs text-center"
          />
          <span>menit</span>
        </label>
        <div className="ml-auto flex items-center gap-2">
          {onCancel && (
            <Button variant="secondary" size="sm" onClick={onCancel} className="h-8 px-3 text-xs">
              Batal
            </Button>
          )}
          <Button size="sm" className="h-8 text-xs font-semibold" disabled={saving} onClick={save}>
            {saving
              ? 'Menyimpan...'
              : initialData
              ? 'Simpan Perubahan'
              : 'Simpan Materi'}
          </Button>
        </div>
      </div>
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  )
}

function typeIcon(type: string) {
  if (type === 'video') return <Video size={14} />
  if (type === 'pdf' || type === 'file') return <File size={14} />
  if (type === 'link') return <Link2 size={14} />
  return <FileText size={14} />
}
