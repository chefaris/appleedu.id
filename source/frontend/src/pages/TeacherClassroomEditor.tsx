import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  BookOpen,
  Copy,
  Edit2,
  Eye,
  EyeOff,
  File,
  FileText,
  Link2,
  Plus,
  RefreshCw,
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

export default function TeacherClassroomEditor() {
  const { id } = useParams()
  const classroomId = Number(id)
  const [course, setCourse] = useState<Classroom | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [addingSection, setAddingSection] = useState(false)
  const [sectionTitle, setSectionTitle] = useState('')
  const [materialSection, setMaterialSection] = useState<number | null>(null)
  const [editingMaterial, setEditingMaterial] = useState<LearningMaterial | null>(null)

  // Clone feature
  const [showCloneModal, setShowCloneModal] = useState(false)
  const [availableSources, setAvailableSources] = useState<Classroom[]>([])
  const [loadingSources, setLoadingSources] = useState(false)
  const [selectedSourceId, setSelectedSourceId] = useState<number>(0)
  const [cloning, setCloning] = useState(false)

  async function load() {
    setLoading(true)
    setError('')
    try {
      const r = await classroomApi.teacher.get(classroomId)
      setCourse(r.data)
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
    await load()
  }

  async function deleteMaterial(m: LearningMaterial) {
    if (!confirm(`Hapus materi “${m.title}”?`)) return
    await classroomApi.teacher.removeMaterial(m.id)
    await load()
  }

  async function openCloneModal() {
    setShowCloneModal(true)
    setLoadingSources(true)
    setError('')
    try {
      const res = await classroomApi.teacher.list({ all_years: true })
      const others = (res.data || []).filter((c) => c.id !== classroomId && (c.materials_count ?? 0) > 0)
      setAvailableSources(others)
      if (others.length > 0) {
        setSelectedSourceId(others[0].id)
      }
    } catch (e) {
      setError('Gagal memuat daftar kelas untuk disalin.')
    } finally {
      setLoadingSources(false)
    }
  }

  async function handleClone() {
    if (!selectedSourceId) return
    setCloning(true)
    setError('')
    setSuccess('')
    try {
      const res = await classroomApi.teacher.cloneContent(classroomId, selectedSourceId)
      setSuccess(
        `Berhasil menyalin ${res.data.cloned_sections_count} chapter dan ${res.data.cloned_materials_count} materi pembelajaran!`
      )
      setShowCloneModal(false)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyalin materi.')
    } finally {
      setCloning(false)
    }
  }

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

  return (
    <AppShell title={course.title}>
      <div className="mb-5">
        <Link
          to="/teacher/classrooms"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft size={14} />
          Kembali ke kelas digital
        </Link>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
      )}

      {success && (
        <div className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {success}
        </div>
      )}

      <Card className="overflow-hidden bg-[#0D1B36] p-0 text-white">
        <div className="p-6 sm:p-8 dashboard-grid">
          <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <div className="flex items-center gap-2">
                <Badge tone={course.status === 'published' ? 'green' : 'amber'}>
                  {course.status === 'published' ? 'Published' : 'Draft'}
                </Badge>
                <span className="text-xs text-slate-400">
                  {course.teaching_assignment?.class_group?.name} • {course.teaching_assignment?.semester?.name}
                </span>
              </div>
              <h2 className="mt-4 text-3xl font-semibold tracking-[-.04em]">{course.title}</h2>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">{course.description}</p>
            </div>
            <Button
              variant={course.status === 'published' ? 'secondary' : 'primary'}
              onClick={toggleCourse}
            >
              {course.status === 'published' ? (
                <>
                  <EyeOff size={16} />
                  Tutup dari siswa
                </>
              ) : (
                <>
                  <Eye size={16} />
                  Publish kelas
                </>
              )}
            </Button>
          </div>
        </div>
      </Card>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[.15em] text-blue-600">Course Builder</p>
          <h3 className="mt-1 text-xl font-semibold">Chapter & materi</h3>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={openCloneModal} className="text-xs">
            <Copy size={15} />
            Salin Materi dari Kelas Lain
          </Button>

          <Button onClick={() => setAddingSection((v) => !v)} className="text-xs">
            <Plus size={16} />
            Tambah chapter
          </Button>
        </div>
      </div>

      {addingSection && (
        <Card className="mt-4 p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              value={sectionTitle}
              onChange={(e) => setSectionTitle(e.target.value)}
              className="focus-ring h-11 flex-1 rounded-xl border border-slate-200 px-3 text-sm"
              placeholder="Contoh: 04 • Komposisi Visual"
            />
            <Button onClick={addSection}>Simpan chapter</Button>
          </div>
        </Card>
      )}

      {/* Clone Modal */}
      {showCloneModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
                  <Copy className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-semibold text-slate-900 text-sm">
                    Salin Materi dari Kelas Lain / Tahun Lalu
                  </h3>
                  <p className="text-xs text-slate-500">
                    Duplikasi seluruh chapter dan bahan ajar ke kelas ini
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowCloneModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-lg hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-xs text-slate-600 leading-5 bg-blue-50/60 p-3.5 rounded-xl border border-blue-100">
                Fitur ini sangat berguna saat <strong>Tahun Ajaran Baru</strong>. Anda dapat menyalin seluruh modul dan materi yang pernah Anda buat pada kelas sebelumnya tanpa perlu mengetik atau upload ulang dari awal.
              </p>

              {loadingSources ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  <RefreshCw className="w-5 h-5 animate-spin mx-auto text-blue-600 mb-2" />
                  Memuat daftar kelas yang tersedia...
                </div>
              ) : availableSources.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 border border-dashed rounded-xl p-4">
                  Tidak ada kelas digital lain yang memiliki materi untuk disalin.
                </div>
              ) : (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-slate-700">
                    Pilih Kelas Sumber Materi:
                  </label>
                  <div className="space-y-2 max-h-60 overflow-y-auto">
                    {availableSources.map((source) => (
                      <label
                        key={source.id}
                        className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-all ${
                          selectedSourceId === source.id
                            ? 'border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/10'
                            : 'border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="radio"
                          name="sourceClassroom"
                          value={source.id}
                          checked={selectedSourceId === source.id}
                          onChange={() => setSelectedSourceId(source.id)}
                          className="mt-1"
                        />
                        <div className="min-w-0 flex-1 text-xs">
                          <p className="font-bold text-slate-900">{source.title}</p>
                          <p className="text-slate-500 mt-0.5">
                            {source.teaching_assignment?.subject?.name} •{' '}
                            {source.teaching_assignment?.class_group?.name}
                          </p>
                          <div className="flex items-center gap-3 mt-1.5 text-[11px] text-blue-600 font-medium">
                            <span>{source.sections_count ?? 0} Chapter</span>
                            <span>•</span>
                            <span>{source.materials_count ?? 0} Materi Pembelajaran</span>
                          </div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50 flex justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowCloneModal(false)}
                disabled={cloning}
              >
                Batal
              </Button>
              <Button
                size="sm"
                onClick={handleClone}
                disabled={cloning || !selectedSourceId || availableSources.length === 0}
              >
                {cloning ? 'Menyalin materi...' : 'Salin Semua Materi'}
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="mt-4 space-y-4">
        {course.sections?.map((section) => (
          <Card key={section.id} className="overflow-hidden p-0">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-5 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <BookOpen size={17} className="text-blue-600" />
                  <h4 className="font-semibold">{section.title}</h4>
                  {section.is_published ? <Badge tone="green">Visible</Badge> : <Badge>Hidden</Badge>}
                </div>
                {section.description && <p className="mt-1 text-xs text-slate-500">{section.description}</p>}
              </div>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setEditingMaterial(null)
                    setMaterialSection(materialSection === section.id ? null : section.id)
                  }}
                >
                  <Plus size={14} />
                  Materi
                </Button>
                <Button size="icon" variant="ghost" onClick={() => deleteSection(section.id)}>
                  <Trash2 size={15} />
                </Button>
              </div>
            </div>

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

            <div className="divide-y divide-slate-100">
              {section.materials?.length ? (
                section.materials.map((m) => {
                  const isEditing = editingMaterial?.id === m.id
                  return (
                    <div key={m.id}>
                      <div
                        className={`grid gap-3 px-5 py-4 sm:grid-cols-[1fr_auto] sm:items-center transition-colors ${
                          isEditing ? 'bg-blue-50/50' : ''
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700">
                            {typeIcon(m.type)}
                          </div>
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-semibold">{m.title}</p>
                              <Badge tone={m.is_published ? 'green' : 'slate'}>
                                {m.is_published ? 'Published' : 'Draft'}
                              </Badge>
                              <Badge>{m.type}</Badge>
                              {isEditing && (
                                <Badge tone="blue" className="animate-pulse">
                                  Sedang diedit
                                </Badge>
                              )}
                            </div>
                            <p className="mt-1 text-xs text-slate-500">
                              {m.summary || 'Belum ada ringkasan'}
                              {m.duration_minutes ? ` • ${m.duration_minutes} menit` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant={isEditing ? 'dark' : 'secondary'}
                            onClick={() => {
                              if (isEditing) {
                                setEditingMaterial(null)
                              } else {
                                setMaterialSection(null)
                                setEditingMaterial(m)
                              }
                            }}
                          >
                            <Edit2 size={14} />
                            {isEditing ? 'Batal' : 'Edit'}
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => toggleMaterial(m)}>
                            {m.is_published ? <EyeOff size={14} /> : <Eye size={14} />}{' '}
                            {m.is_published ? 'Sembunyikan' : 'Publish'}
                          </Button>
                          <Button size="icon" variant="ghost" onClick={() => deleteMaterial(m)}>
                            <Trash2 size={15} />
                          </Button>
                        </div>
                      </div>

                      {isEditing && (
                        <div className="px-5 pb-5">
                          <MaterialForm
                            sectionId={section.id}
                            initialMaterial={m}
                            onDone={async () => {
                              setEditingMaterial(null)
                              await load()
                            }}
                            onCancel={() => setEditingMaterial(null)}
                          />
                        </div>
                      )}
                    </div>
                  )
                })
              ) : (
                <div className="px-5 py-8 text-center text-xs text-slate-400">
                  Belum ada materi pada chapter ini.
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>

      {!course.sections?.length && (
        <Card className="mt-4 border-dashed p-8 text-center shadow-none space-y-3">
          <p className="text-sm font-semibold">Mulai dari chapter pertama</p>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Buat chapter baru untuk kelas ini, atau salin seluruh chapter dan materi dari kelas tahun lalu dalam 1 klik.
          </p>
          <div className="pt-2 flex justify-center gap-2">
            <Button size="sm" variant="secondary" onClick={openCloneModal}>
              <Copy size={15} />
              Salin dari Kelas Lalu
            </Button>
            <Button size="sm" onClick={() => setAddingSection(true)}>
              <Plus size={15} />
              Buat Chapter Baru
            </Button>
          </div>
        </Card>
      )}
    </AppShell>
  )
}

function MaterialForm({
  sectionId,
  initialMaterial,
  onDone,
  onCancel,
}: {
  sectionId: number
  initialMaterial?: LearningMaterial | null
  onDone: () => void | Promise<void>
  onCancel?: () => void
}) {
  const isEditing = Boolean(initialMaterial)
  const [form, setForm] = useState<{
    title: string
    type: LearningMaterial['type']
    summary: string
    content: string
    external_url: string
    duration_minutes: number
    is_published: boolean
  }>({
    title: initialMaterial?.title ?? '',
    type: (initialMaterial?.type as LearningMaterial['type']) ?? 'text',
    summary: initialMaterial?.summary ?? '',
    content: initialMaterial?.content ?? '',
    external_url: initialMaterial?.external_url ?? '',
    duration_minutes: initialMaterial?.duration_minutes ?? 10,
    is_published: initialMaterial ? Boolean(initialMaterial.is_published) : true,
  })
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (initialMaterial) {
      setForm({
        title: initialMaterial.title ?? '',
        type: initialMaterial.type,
        summary: initialMaterial.summary ?? '',
        content: initialMaterial.content ?? '',
        external_url: initialMaterial.external_url ?? '',
        duration_minutes: initialMaterial.duration_minutes ?? 10,
        is_published: Boolean(initialMaterial.is_published),
      })
      setFile(null)
      setError('')
    }
  }, [initialMaterial])

  async function save() {
    if (!form.title.trim()) {
      setError('Judul materi wajib diisi.')
      return
    }
    setSaving(true)
    setError('')
    try {
      await classroomApi.teacher.saveMaterial(
        sectionId,
        initialMaterial ? initialMaterial.id : null,
        { ...form, file }
      )
      await onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menyimpan materi.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div
      className={`p-5 ${
        isEditing
          ? 'mt-3 rounded-2xl border border-blue-200 bg-blue-50/40 shadow-sm'
          : 'border-b border-slate-100 bg-blue-50/35'
      }`}
    >
      <div className="mb-4 flex items-center justify-between border-b border-slate-200/70 pb-3">
        <div className="flex items-center gap-2">
          {isEditing ? <Edit2 size={16} className="text-blue-600" /> : <Plus size={16} className="text-blue-600" />}
          <h5 className="text-sm font-semibold text-slate-800">
            {isEditing ? `Edit Materi: ${initialMaterial?.title}` : 'Tambah Materi Baru'}
          </h5>
        </div>
        {onCancel && (
          <Button size="sm" variant="ghost" onClick={onCancel} className="h-8 text-xs text-slate-500 hover:text-slate-800">
            <X size={14} className="mr-1" />
            Batal
          </Button>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <label>
          <span className="mb-1.5 block text-[11px] font-semibold text-slate-500">Judul materi</span>
          <input
            value={form.title}
            onChange={(e) => setForm((v) => ({ ...v, title: e.target.value }))}
            className="focus-ring h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            placeholder="Contoh: Pengenalan HTML & CSS Dasar"
          />
        </label>
        <label>
          <span className="mb-1.5 block text-[11px] font-semibold text-slate-500">Tipe</span>
          <select
            value={form.type}
            onChange={(e) => setForm((v) => ({ ...v, type: e.target.value as LearningMaterial['type'] }))}
            className="focus-ring h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
          >
            {materialTypes.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <label className="lg:col-span-2">
          <span className="mb-1.5 block text-[11px] font-semibold text-slate-500">Ringkasan</span>
          <input
            value={form.summary}
            onChange={(e) => setForm((v) => ({ ...v, summary: e.target.value }))}
            className="focus-ring h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
            placeholder="Ringkasan singkat materi yang akan ditampilkan pada daftar materi"
          />
        </label>
        {form.type === 'text' && (
          <label className="lg:col-span-2">
            <span className="mb-1.5 block text-[11px] font-semibold text-slate-500">Isi materi</span>
            <textarea
              value={form.content}
              onChange={(e) => setForm((v) => ({ ...v, content: e.target.value }))}
              className="focus-ring min-h-32 w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"
              placeholder="Tuliskan isi materi lengkap disini..."
            />
          </label>
        )}
        {['video', 'link', 'pdf', 'file'].includes(form.type) && (
          <label className="lg:col-span-2">
            <span className="mb-1.5 block text-[11px] font-semibold text-slate-500">
              URL eksternal (opsional bila upload file)
            </span>
            <input
              value={form.external_url}
              onChange={(e) => setForm((v) => ({ ...v, external_url: e.target.value }))}
              className="focus-ring h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              placeholder="https://..."
            />
          </label>
        )}
        {['pdf', 'file', 'video'].includes(form.type) && (
          <div className="space-y-2 lg:col-span-2">
            <span className="block text-[11px] font-semibold text-slate-500">
              Upload file (maks. 64 MB)
            </span>
            {isEditing && initialMaterial?.original_name && (
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
                <File size={15} className="shrink-0 text-blue-600" />
                <span className="truncate">
                  File saat ini: <strong className="text-slate-800">{initialMaterial.original_name}</strong>
                </span>
                <span className="ml-auto shrink-0 text-[11px] text-slate-400">
                  (Pilih file baru di bawah jika ingin mengganti)
                </span>
              </div>
            )}
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              className="block w-full rounded-xl border border-slate-200 bg-white p-2 text-xs"
            />
          </div>
        )}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-4">
        <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
          <input
            type="checkbox"
            checked={form.is_published}
            onChange={(e) => setForm((v) => ({ ...v, is_published: e.target.checked }))}
            className="rounded border-slate-300"
          />{' '}
          Publish langsung
        </label>
        <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
          Estimasi durasi{' '}
          <input
            type="number"
            min={1}
            value={form.duration_minutes}
            onChange={(e) => setForm((v) => ({ ...v, duration_minutes: Number(e.target.value) }))}
            className="h-9 w-20 rounded-lg border border-slate-200 bg-white px-2 text-center"
          />{' '}
          menit
        </label>
        <div className="ml-auto flex items-center gap-2">
          {onCancel && (
            <Button size="sm" variant="secondary" disabled={saving} onClick={onCancel}>
              Batal
            </Button>
          )}
          <Button size="sm" disabled={saving} onClick={save}>
            {saving ? 'Menyimpan...' : isEditing ? 'Simpan Perubahan' : 'Simpan Materi'}
          </Button>
        </div>
      </div>
      {error && <p className="mt-3 text-xs text-red-600">{error}</p>}
    </div>
  )
}

function typeIcon(type: string) {
  if (type === 'video') return <Video size={17} />
  if (type === 'pdf' || type === 'file') return <File size={17} />
  if (type === 'link') return <Link2 size={17} />
  return <FileText size={17} />
}
