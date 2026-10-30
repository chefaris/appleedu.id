import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import {
  BookOpen,
  FileUp,
  Filter,
  GraduationCap,
  Layers3,
  MessageCircle,
  Plus,
  RotateCcw,
  School,
  Search,
  Trash2,
  UserRoundCheck,
  Users,
  X,
} from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge, Button, Card, Input } from '@/components/ui'
import {
  academicApi,
  type AcademicYear,
  type ClassGroup,
  type Enrollment,
  type Major,
  type Overview,
  type Semester,
  type Student,
  type Subject,
  type Teacher,
  type TeachingAssignment,
} from '@/features/academic/api'
import { AcademicImportDialog } from '@/pages/admin/AcademicImportDialog'

export type AcademicTab =
  | 'years'
  | 'semesters'
  | 'majors'
  | 'classes'
  | 'subjects'
  | 'teachers'
  | 'students'
  | 'enrollments'
  | 'assignments'

type Tab = AcademicTab
type Entity =
  | AcademicYear
  | Semester
  | Major
  | ClassGroup
  | Subject
  | Student
  | Teacher
  | Enrollment
  | TeachingAssignment

const tabs: [Tab, string][] = [
  ['years', 'Tahun Ajaran'],
  ['semesters', 'Semester'],
  ['majors', 'Jurusan'],
  ['classes', 'Kelas/Rombel'],
  ['subjects', 'Mata Pelajaran'],
  ['teachers', 'Guru'],
  ['students', 'Siswa'],
  ['enrollments', 'Penempatan Siswa'],
  ['assignments', 'Penugasan'],
]

export default function AdminAcademic() {
  const [tab, setTab] = useState<Tab>('years')
  const [overview, setOverview] = useState<Overview | null>(null)
  const [rows, setRows] = useState<Entity[]>([])
  const [years, setYears] = useState<AcademicYear[]>([])
  const [semesters, setSemesters] = useState<Semester[]>([])
  const [majors, setMajors] = useState<Major[]>([])
  const [classes, setClasses] = useState<ClassGroup[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [teachers, setTeachers] = useState<Teacher[]>([])
  const [students, setStudents] = useState<Student[]>([])
  const [loading, setLoading] = useState(true)
  const [formOpen, setFormOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState<Entity | null>(null)
  const [error, setError] = useState('')

  // Filter & Search states
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [filterYearId, setFilterYearId] = useState('all')
  const [filterMajorId, setFilterMajorId] = useState('all')
  const [filterGradeLevel, setFilterGradeLevel] = useState('all')
  const [filterCategory, setFilterCategory] = useState('all')
  const [filterClassId, setFilterClassId] = useState('all')
  const [filterSubjectId, setFilterSubjectId] = useState('all')
  const [filterTeacherId, setFilterTeacherId] = useState('all')
  const [filterSemesterId, setFilterSemesterId] = useState('all')

  const requestId = useRef(0)

  function resetFilters() {
    setSearch('')
    setStatusFilter('all')
    setFilterYearId('all')
    setFilterMajorId('all')
    setFilterGradeLevel('all')
    setFilterCategory('all')
    setFilterClassId('all')
    setFilterSubjectId('all')
    setFilterTeacherId('all')
    setFilterSemesterId('all')
  }

  async function load() {
    const current = ++requestId.current
    setLoading(true)
    setError('')
    try {
      const [ov, y, sem, m, c, sub, t, stu] = await Promise.all([
        academicApi.overview(),
        academicApi.years(),
        academicApi.semesters(),
        academicApi.majors(),
        academicApi.classes(),
        academicApi.subjects(),
        academicApi.teachers(),
        academicApi.students(),
      ])

      if (current !== requestId.current) return

      setOverview(ov.data)
      setYears(y.data)
      setSemesters(sem.data)
      setMajors(m.data)
      setClasses(c.data)
      setSubjects(sub.data)
      setTeachers(t.data)
      setStudents(stu.data)

      const map = {
        years: Promise.resolve(y),
        semesters: Promise.resolve(sem),
        majors: Promise.resolve(m),
        classes: Promise.resolve(c),
        subjects: Promise.resolve(sub),
        teachers: search ? academicApi.teachers(search) : Promise.resolve(t),
        students: search ? academicApi.students(search) : Promise.resolve(stu),
        enrollments: academicApi.enrollments(),
        assignments: academicApi.assignments(),
      } as const

      const result = await map[tab]
      if (current === requestId.current) {
        setRows(result.data as Entity[])
      }
    } catch (e) {
      if (current === requestId.current) {
        setError(e instanceof Error ? e.message : 'Gagal memuat data')
      }
    } finally {
      if (current === requestId.current) setLoading(false)
    }
  }

  useEffect(() => {
    void load()
  }, [tab])

  const title = useMemo(() => tabs.find(x => x[0] === tab)?.[1] ?? '', [tab])

  const hasActiveFilter = useMemo(() => {
    if (search.trim() !== '') return true
    if (statusFilter !== 'all') return true
    if (tab === 'semesters' && filterYearId !== 'all') return true
    if (
      tab === 'classes' &&
      (filterYearId !== 'all' || filterMajorId !== 'all' || filterGradeLevel !== 'all')
    )
      return true
    if (tab === 'subjects' && filterCategory !== 'all') return true
    if (tab === 'enrollments' && filterClassId !== 'all') return true
    if (
      tab === 'assignments' &&
      (filterClassId !== 'all' ||
        filterSubjectId !== 'all' ||
        filterTeacherId !== 'all' ||
        filterSemesterId !== 'all')
    )
      return true
    return false
  }, [
    tab,
    search,
    statusFilter,
    filterYearId,
    filterMajorId,
    filterGradeLevel,
    filterCategory,
    filterClassId,
    filterSubjectId,
    filterTeacherId,
    filterSemesterId,
  ])

  const availableGradeLevels = useMemo(() => {
    const set = new Set<number>()
    classes.forEach(c => {
      if (c.grade_level) set.add(c.grade_level)
    })
    const list = Array.from(set).sort((a, b) => a - b)
    return list.length ? list : [10, 11, 12]
  }, [classes])

  // Filtered rows memo
  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase()

    return rows.filter((r: any) => {
      // 1. Status Filter
      if (statusFilter !== 'all') {
        if (tab === 'enrollments') {
          if (r.status !== statusFilter) return false
        } else if (tab === 'students' || tab === 'teachers') {
          if (r.status !== statusFilter) return false
        } else {
          const isActive = Boolean(r.is_active)
          if (statusFilter === 'active' && !isActive) return false
          if (statusFilter === 'inactive' && isActive) return false
        }
      }

      // 2. Tab Specific Dropdown Filters
      if (tab === 'semesters') {
        if (filterYearId !== 'all' && String(r.academic_year_id) !== filterYearId) return false
      }

      if (tab === 'classes') {
        if (filterYearId !== 'all' && String(r.academic_year_id) !== filterYearId) return false
        if (filterMajorId !== 'all') {
          if (filterMajorId === 'umum' && r.major_id) return false
          if (filterMajorId !== 'umum' && String(r.major_id) !== filterMajorId) return false
        }
        if (filterGradeLevel !== 'all' && String(r.grade_level) !== filterGradeLevel) return false
      }

      if (tab === 'subjects') {
        if (filterCategory !== 'all' && r.category !== filterCategory) return false
      }

      if (tab === 'enrollments') {
        if (filterClassId !== 'all' && String(r.class_group_id) !== filterClassId) return false
      }

      if (tab === 'assignments') {
        if (filterClassId !== 'all' && String(r.class_group_id) !== filterClassId) return false
        if (filterSubjectId !== 'all' && String(r.subject_id) !== filterSubjectId) return false
        if (filterTeacherId !== 'all' && String(r.teacher_id) !== filterTeacherId) return false
        if (filterSemesterId !== 'all' && String(r.semester_id) !== filterSemesterId) return false
      }

      // 3. Search query filter
      if (q) {
        if (tab === 'years') {
          const name = String(r.name ?? '').toLowerCase()
          const starts = String(r.starts_on ?? '').toLowerCase()
          const ends = String(r.ends_on ?? '').toLowerCase()
          if (!name.includes(q) && !starts.includes(q) && !ends.includes(q)) return false
        } else if (tab === 'semesters') {
          const name = String(r.name ?? '').toLowerCase()
          const num = String(r.number ?? '')
          const year = String(r.academic_year?.name ?? '').toLowerCase()
          if (!name.includes(q) && !num.includes(q) && !year.includes(q)) return false
        } else if (tab === 'majors') {
          const code = String(r.code ?? '').toLowerCase()
          const name = String(r.name ?? '').toLowerCase()
          const desc = String(r.description ?? '').toLowerCase()
          if (!code.includes(q) && !name.includes(q) && !desc.includes(q)) return false
        } else if (tab === 'classes') {
          const name = String(r.name ?? '').toLowerCase()
          const majorName = String(r.major?.name ?? '').toLowerCase()
          const majorCode = String(r.major?.code ?? '').toLowerCase()
          const year = String(r.academic_year?.name ?? '').toLowerCase()
          const homeroom = String(r.homeroom_teacher?.name ?? '').toLowerCase()
          const grade = String(r.grade_level ?? '')
          if (
            !name.includes(q) &&
            !majorName.includes(q) &&
            !majorCode.includes(q) &&
            !year.includes(q) &&
            !homeroom.includes(q) &&
            !grade.includes(q)
          )
            return false
        } else if (tab === 'subjects') {
          const code = String(r.code ?? '').toLowerCase()
          const name = String(r.name ?? '').toLowerCase()
          const cat = String(r.category ?? '').toLowerCase()
          const desc = String(r.description ?? '').toLowerCase()
          if (!code.includes(q) && !name.includes(q) && !cat.includes(q) && !desc.includes(q))
            return false
        } else if (tab === 'teachers') {
          const name = String(r.name ?? '').toLowerCase()
          const username = String(r.username ?? '').toLowerCase()
          const email = String(r.email ?? '').toLowerCase()
          const nip = String(r.teacher_profile?.employee_no ?? '').toLowerCase()
          const phone = String(r.phone ?? r.teacher_profile?.phone ?? '').toLowerCase()
          const exp = String(r.teacher_profile?.expertise ?? '').toLowerCase()
          if (
            !name.includes(q) &&
            !username.includes(q) &&
            !email.includes(q) &&
            !nip.includes(q) &&
            !phone.includes(q) &&
            !exp.includes(q)
          )
            return false
        } else if (tab === 'students') {
          const name = String(r.name ?? '').toLowerCase()
          const username = String(r.username ?? '').toLowerCase()
          const email = String(r.email ?? '').toLowerCase()
          const nis = String(r.student_profile?.nis ?? '').toLowerCase()
          const nisn = String(r.student_profile?.nisn ?? '').toLowerCase()
          const phone = String(r.phone ?? r.student_profile?.phone ?? '').toLowerCase()
          const parentName = String(r.student_profile?.parent_name ?? '').toLowerCase()
          const parentPhone = String(r.student_profile?.parent_phone ?? '').toLowerCase()
          if (
            !name.includes(q) &&
            !username.includes(q) &&
            !email.includes(q) &&
            !nis.includes(q) &&
            !nisn.includes(q) &&
            !phone.includes(q) &&
            !parentName.includes(q) &&
            !parentPhone.includes(q)
          )
            return false
        } else if (tab === 'enrollments') {
          const studentName = String(r.student?.name ?? '').toLowerCase()
          const username = String(r.student?.username ?? '').toLowerCase()
          const email = String(r.student?.email ?? '').toLowerCase()
          const nis = String(r.student?.student_profile?.nis ?? '').toLowerCase()
          const className = String(r.class_group?.name ?? '').toLowerCase()
          if (
            !studentName.includes(q) &&
            !username.includes(q) &&
            !email.includes(q) &&
            !nis.includes(q) &&
            !className.includes(q)
          )
            return false
        } else if (tab === 'assignments') {
          const subName = String(r.subject?.name ?? '').toLowerCase()
          const subCode = String(r.subject?.code ?? '').toLowerCase()
          const teacherName = String(r.teacher?.name ?? '').toLowerCase()
          const className = String(r.class_group?.name ?? '').toLowerCase()
          const semName = String(r.semester?.name ?? '').toLowerCase()
          if (
            !subName.includes(q) &&
            !subCode.includes(q) &&
            !teacherName.includes(q) &&
            !className.includes(q) &&
            !semName.includes(q)
          )
            return false
        }
      }

      return true
    })
  }, [
    rows,
    tab,
    search,
    statusFilter,
    filterYearId,
    filterMajorId,
    filterGradeLevel,
    filterCategory,
    filterClassId,
    filterSubjectId,
    filterTeacherId,
    filterSemesterId,
  ])

  async function remove(id: number) {
    if (!confirm(`Hapus data ${title.toLowerCase()} ini? Tindakan ini tidak dapat dibatalkan.`))
      return
    const resource = {
      years: 'academic-years',
      semesters: 'semesters',
      majors: 'majors',
      classes: 'classes',
      subjects: 'subjects',
      teachers: 'teachers',
      students: 'students',
      enrollments: 'enrollments',
      assignments: 'teaching-assignments',
    }[tab]
    setError('')
    try {
      await academicApi.remove(resource, id)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Gagal menghapus data.')
    }
  }

  return (
    <AppShell title="Master Akademik">
      <PageHeader
        eyebrow="Admin • Phase 04"
        title="Master Data Akademik"
        description="Satu pusat untuk struktur akademik sekolah, pengguna, penempatan siswa ke rombel, dan penugasan mengajar."
        action={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => setImportOpen(true)}>
              <FileUp size={16} />
              Import
            </Button>
            <Button
              onClick={() => {
                setEditing(null)
                setFormOpen(true)
              }}
            >
              <Plus size={16} />
              Tambah {title}
            </Button>
          </div>
        }
      />

      <div className="grid gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <Stat icon={<GraduationCap />} n={overview?.academic_years} t="Tahun Ajaran" />
        <Stat icon={<School />} n={overview?.classes} t="Rombel" />
        <Stat icon={<Layers3 />} n={overview?.majors} t="Jurusan" />
        <Stat icon={<BookOpen />} n={overview?.subjects} t="Mapel" />
        <Stat icon={<UserRoundCheck />} n={overview?.teachers} t="Guru" />
        <Stat icon={<Users />} n={overview?.students} t="Siswa" />
      </div>

      <Card className="mt-6 overflow-hidden">
        {/* Navigation Tabs */}
        <div className="border-b border-slate-200 p-3">
          <div className="flex gap-2 overflow-x-auto">
            {tabs.map(([k, l]) => (
              <button
                key={k}
                onClick={() => {
                  setTab(k)
                  resetFilters()
                }}
                className={`whitespace-nowrap rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  tab === k ? 'bg-slate-950 text-white' : 'text-slate-500 hover:bg-slate-50'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {/* Toolbar Baris 1: Judul Submenu & Universal Search Input */}
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-semibold text-slate-800">{title}</h2>
              <Badge tone="blue" className="text-[11px] font-normal">
                {filteredRows.length}{' '}
                {filteredRows.length !== rows.length ? `dari ${rows.length}` : ''} data
              </Badge>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {loading
                ? 'Memuat data...'
                : `Kelola, cari, dan filter data ${title.toLowerCase()} sekolah.`}
            </p>
          </div>

          <div className="relative w-full sm:w-80">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <Input
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter' && (tab === 'students' || tab === 'teachers')) {
                  void load()
                }
              }}
              className="h-9 pl-9 pr-8 text-xs"
              placeholder={searchPlaceholder(tab)}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
                title="Hapus pencarian"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Toolbar Baris 2: Filter Panel Contextual untuk Setiap Submenu */}
        <div className="flex flex-wrap items-center gap-2.5 border-b border-slate-100 bg-slate-50/75 px-4 py-2.5 text-xs">
          <div className="flex items-center gap-1.5 font-medium text-slate-500">
            <Filter size={13} className="text-slate-400" />
            <span>Filter:</span>
          </div>

          {/* Status Filter Dropdown */}
          {tab !== 'assignments' && (
            <FilterSelect
              label="Status"
              value={statusFilter}
              onChange={setStatusFilter}
            >
              <option value="all">Semua Status</option>
              {tab === 'enrollments' ? (
                <>
                  <option value="active">Aktif</option>
                  <option value="completed">Selesai / Lulus</option>
                  <option value="transferred">Pindah</option>
                </>
              ) : (
                <>
                  <option value="active">Aktif</option>
                  <option value="inactive">Nonaktif</option>
                </>
              )}
            </FilterSelect>
          )}

          {/* Tab Specific Filters */}
          {tab === 'semesters' && (
            <FilterSelect
              label="Tahun Ajaran"
              value={filterYearId}
              onChange={setFilterYearId}
            >
              <option value="all">Semua Tahun Ajaran</option>
              {years.map(y => (
                <option key={y.id} value={String(y.id)}>
                  {y.name}
                </option>
              ))}
            </FilterSelect>
          )}

          {tab === 'classes' && (
            <>
              <FilterSelect
                label="Tahun Ajaran"
                value={filterYearId}
                onChange={setFilterYearId}
              >
                <option value="all">Semua Tahun Ajaran</option>
                {years.map(y => (
                  <option key={y.id} value={String(y.id)}>
                    {y.name}
                  </option>
                ))}
              </FilterSelect>

              <FilterSelect
                label="Jurusan"
                value={filterMajorId}
                onChange={setFilterMajorId}
              >
                <option value="all">Semua Jurusan</option>
                <option value="umum">Umum (Tanpa Jurusan)</option>
                {majors.map(m => (
                  <option key={m.id} value={String(m.id)}>
                    {m.code} — {m.name}
                  </option>
                ))}
              </FilterSelect>

              <FilterSelect
                label="Tingkat"
                value={filterGradeLevel}
                onChange={setFilterGradeLevel}
              >
                <option value="all">Semua Tingkat</option>
                {availableGradeLevels.map(lvl => (
                  <option key={lvl} value={String(lvl)}>
                    Kelas {lvl}
                  </option>
                ))}
              </FilterSelect>
            </>
          )}

          {tab === 'subjects' && (
            <FilterSelect
              label="Kategori"
              value={filterCategory}
              onChange={setFilterCategory}
            >
              <option value="all">Semua Kategori</option>
              <option value="kejuruan">Kejuruan</option>
              <option value="umum">Umum</option>
              <option value="muatan_lokal">Muatan Lokal</option>
            </FilterSelect>
          )}

          {tab === 'enrollments' && (
            <FilterSelect
              label="Kelas / Rombel"
              value={filterClassId}
              onChange={setFilterClassId}
            >
              <option value="all">Semua Rombel</option>
              {classes.map(c => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </FilterSelect>
          )}

          {tab === 'assignments' && (
            <>
              <FilterSelect
                label="Kelas"
                value={filterClassId}
                onChange={setFilterClassId}
              >
                <option value="all">Semua Kelas</option>
                {classes.map(c => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </FilterSelect>

              <FilterSelect
                label="Mata Pelajaran"
                value={filterSubjectId}
                onChange={setFilterSubjectId}
              >
                <option value="all">Semua Mapel</option>
                {subjects.map(s => (
                  <option key={s.id} value={String(s.id)}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </FilterSelect>

              <FilterSelect
                label="Guru"
                value={filterTeacherId}
                onChange={setFilterTeacherId}
              >
                <option value="all">Semua Guru</option>
                {teachers.map(t => (
                  <option key={t.id} value={String(t.id)}>
                    {t.name}
                  </option>
                ))}
              </FilterSelect>

              <FilterSelect
                label="Semester"
                value={filterSemesterId}
                onChange={setFilterSemesterId}
              >
                <option value="all">Semua Semester</option>
                {semesters.map(sem => (
                  <option key={sem.id} value={String(sem.id)}>
                    {sem.academic_year?.name ? `${sem.academic_year.name} • ` : ''}
                    {sem.name}
                  </option>
                ))}
              </FilterSelect>
            </>
          )}

          {/* Tombol Reset Filter */}
          {hasActiveFilter && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-rose-600 transition hover:bg-rose-50"
            >
              <RotateCcw size={12} />
              Reset Filter
            </button>
          )}
        </div>

        {error && <div className="m-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-sm">
            <thead className="bg-slate-50 text-left text-[11px] uppercase tracking-wide text-slate-400">
              <tr>
                <th className="px-5 py-3">Kode / Identitas</th>
                <th className="px-5 py-3">Nama</th>
                <th className="px-5 py-3">Detail</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((r: any) => (
                <tr key={r.id} className="border-t border-slate-100 hover:bg-slate-50/50">
                  <td className="px-5 py-4 font-mono text-xs text-slate-500">
                    {identity(tab, r)}
                  </td>
                  <td className="px-5 py-4 font-semibold text-slate-800">{nameOf(tab, r)}</td>
                  <td className="px-5 py-4 text-xs text-slate-500">{detail(tab, r)}</td>
                  <td className="px-5 py-4">{statusBadge(tab, r)}</td>
                  <td className="px-5 py-4 text-right">
                    {getWhatsAppUrl(tab, r) && (
                      <a
                        href={getWhatsAppUrl(tab, r)!}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mr-1 inline-flex h-8 w-8 items-center justify-center rounded-lg text-emerald-600 hover:bg-emerald-50"
                        title="Hubungi via WhatsApp"
                      >
                        <MessageCircle size={15} />
                      </a>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setEditing(r)
                        setFormOpen(true)
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      size="icon"
                      variant="ghost"
                      className="text-red-500"
                      onClick={() => void remove(r.id)}
                    >
                      <Trash2 size={15} />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {!loading && filteredRows.length === 0 && (
            <div className="p-10 text-center text-sm text-slate-500">
              {rows.length === 0 ? (
                <p className="text-slate-400">Belum ada data {title.toLowerCase()}.</p>
              ) : (
                <div className="space-y-2">
                  <p className="font-semibold text-slate-700">
                    Tidak ada data yang sesuai filter atau kata kunci pencarian.
                  </p>
                  <p className="text-xs text-slate-400">
                    Coba sesuaikan kata kunci pencarian atau bersihkan filter yang aktif.
                  </p>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={resetFilters}
                    className="mt-2 text-xs"
                  >
                    <RotateCcw size={13} className="mr-1.5" />
                    Reset Semua Filter
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </Card>

      {formOpen && (
        <Editor
          tab={tab}
          entity={editing as any}
          years={years}
          semesters={semesters}
          majors={majors}
          classes={classes}
          subjects={subjects}
          teachers={teachers}
          students={students}
          onClose={() => setFormOpen(false)}
          onSaved={async () => {
            setFormOpen(false)
            await load()
          }}
        />
      )}

      {importOpen && (
        <AcademicImportDialog
          tab={tab}
          onClose={() => setImportOpen(false)}
          onImported={async () => {
            await load()
          }}
        />
      )}
    </AppShell>
  )
}

function Stat({ icon, n, t }: { icon: ReactNode; n?: number; t: string }) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <div className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-700">
          {icon}
        </div>
        <div>
          <p className="text-xl font-semibold">{n ?? '—'}</p>
          <p className="text-[11px] text-slate-500">{t}</p>
        </div>
      </div>
    </Card>
  )
}

function FilterSelect({
  label,
  value,
  onChange,
  children,
}: {
  label?: string
  value: string
  onChange: (v: string) => void
  children: ReactNode
}) {
  return (
    <div className="flex items-center gap-1.5">
      {label && <span className="whitespace-nowrap text-[11px] font-medium text-slate-500">{label}:</span>}
      <select
        value={value}
        onChange={e => onChange(e.target.value)}
        className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-700 shadow-sm outline-none transition focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
      >
        {children}
      </select>
    </div>
  )
}

function formatSimpleDate(val?: string | null): string {
  if (!val) return '—'
  const clean = String(val).slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return clean
  const [y, m, d] = clean.split('-')
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des']
  const mi = Number(m) - 1
  return `${Number(d)} ${months[mi] ?? m} ${y}`
}

function searchPlaceholder(tab: Tab): string {
  switch (tab) {
    case 'years':
      return 'Cari tahun ajaran (contoh: 2026/2027)...'
    case 'semesters':
      return 'Cari semester (Ganjil, Genap, S1)...'
    case 'majors':
      return 'Cari kode, nama jurusan, deskripsi...'
    case 'classes':
      return 'Cari nama rombel (contoh: XI DKV 1)...'
    case 'subjects':
      return 'Cari kode mapel, nama mata pelajaran...'
    case 'teachers':
      return 'Cari nama, NIP, email, nomor WA guru...'
    case 'students':
      return 'Cari nama, NIS, NISN, email, nomor WA...'
    case 'enrollments':
      return 'Cari nama siswa, NIS, rombel...'
    case 'assignments':
      return 'Cari mapel, guru, rombel, semester...'
    default:
      return 'Cari data...'
  }
}

function identity(tab: Tab, r: any) {
  if (tab === 'students') return r.student_profile?.nis ?? r.username
  if (tab === 'teachers') return r.teacher_profile?.employee_no ?? r.username
  if (tab === 'years') return r.name
  if (tab === 'semesters') return `S${r.number}`
  if (tab === 'enrollments') return r.student?.student_profile?.nis ?? r.student?.username ?? `#${r.id}`
  if (tab === 'assignments') return r.subject?.code ?? `#${r.id}`
  return r.code ?? `#${r.id}`
}

function nameOf(tab: Tab, r: any) {
  if (tab === 'enrollments') return r.student?.name ?? 'Penempatan Siswa'
  if (tab === 'assignments') return `${r.subject?.name ?? 'Mapel'} — ${r.teacher?.name ?? 'Guru'}`
  return r.name
}

function detail(tab: Tab, r: any) {
  if (tab === 'years') return `${formatSimpleDate(r.starts_on)} s/d ${formatSimpleDate(r.ends_on)}`
  if (tab === 'semesters')
    return `${r.academic_year?.name ?? ''} • ${formatSimpleDate(r.starts_on)} s/d ${formatSimpleDate(r.ends_on)}`
  if (tab === 'classes')
    return `${r.major?.code ?? 'Umum'} • Kelas ${r.grade_level} • kapasitas ${r.capacity}`
  if (tab === 'subjects') return `Kategori: ${r.category}`
  if (tab === 'teachers')
    return `${r.teacher_profile?.expertise ?? 'Guru'} • WA: ${r.phone ?? r.teacher_profile?.phone ?? '—'}`
  if (tab === 'students')
    return `${r.email} • WA: ${r.phone ?? r.student_profile?.phone ?? '—'}`
  if (tab === 'enrollments') {
    const statusLabel =
      r.status === 'active'
        ? 'Aktif'
        : r.status === 'completed'
          ? 'Selesai / Lulus'
          : r.status === 'transferred'
            ? 'Pindah'
            : r.status
    return `${r.class_group?.name ?? 'Rombel'} • Status: ${statusLabel}`
  }
  if (tab === 'assignments')
    return `${r.class_group?.name ?? 'Rombel'} • ${r.semester?.name ?? 'Semester'} • ${r.weekly_hours} JP/minggu`
  return r.description ?? '—'
}

function statusBadge(tab: Tab, r: any) {
  if (tab === 'enrollments') {
    if (r.status === 'completed') return <Badge tone="blue">Selesai</Badge>
    if (r.status === 'transferred') return <Badge tone="amber">Pindah</Badge>
    return <Badge tone="green">Aktif</Badge>
  }
  const isInactive = r.status === 'inactive' || r.is_active === false
  return <Badge tone={isInactive ? 'slate' : 'green'}>{isInactive ? 'Nonaktif' : 'Aktif'}</Badge>
}

function getWhatsAppUrl(tab: Tab, r: any): string | null {
  let phone: string | null = null
  if (tab === 'teachers') {
    phone = r.phone ?? r.teacher_profile?.phone ?? null
  } else if (tab === 'students') {
    phone = r.phone ?? r.student_profile?.phone ?? null
  } else if (tab === 'enrollments') {
    phone = r.student?.phone ?? r.student?.student_profile?.phone ?? null
  }
  if (!phone) return null
  const cleaned = String(phone).replace(/[^0-9]/g, '').replace(/^0/, '62')
  return cleaned ? `https://wa.me/${cleaned}` : null
}


function Editor({tab,entity,years,semesters,majors,classes,subjects,teachers,students,onClose,onSaved}:{tab:Tab;entity:any;years:AcademicYear[];semesters:Semester[];majors:Major[];classes:ClassGroup[];subjects:Subject[];teachers:Teacher[];students:Student[];onClose:()=>void;onSaved:()=>void|Promise<void>}){
 const [f,setF]=useState<any>(()=>defaults(tab,entity,years,semesters,majors,classes,subjects,teachers,students)),[saving,setSaving]=useState(false),[error,setError]=useState('')
 const set=(k:string,v:any)=>setF((x:any)=>({...x,[k]:v}))
 async function submit(e:FormEvent){e.preventDefault();if(saving)return;setSaving(true);setError('');try{const resource={years:'academic-years',semesters:'semesters',majors:'majors',classes:'classes',subjects:'subjects',teachers:'teachers',students:'students',enrollments:'enrollments',assignments:'teaching-assignments'}[tab];await academicApi.save(resource,entity?.id??null,f);await onSaved()}catch(e){setError(e instanceof Error?e.message:'Gagal menyimpan')}finally{setSaving(false)}}
 return <div className="fixed inset-0 z-[80] bg-slate-950/30 backdrop-blur-sm" onMouseDown={onClose}><div className="ml-auto h-full w-full max-w-xl overflow-y-auto bg-white shadow-2xl" onMouseDown={e=>e.stopPropagation()}><div className="sticky top-0 flex items-center justify-between border-b border-slate-200 bg-white p-5"><div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-blue-600">Master Akademik</p><h3 className="mt-1 text-lg font-semibold">{entity?'Edit':'Tambah'} {tabs.find(x=>x[0]===tab)?.[1]}</h3></div><Button variant="ghost" size="icon" onClick={onClose}><X size={18}/></Button></div><form onSubmit={submit} className="space-y-4 p-5">{fields(tab,f,set,years,semesters,majors,classes,subjects,teachers,students,Boolean(entity))}{entity&&(tab==='students'||tab==='teachers')&&<Field label="Status akun"><Select value={f.status} onChange={v=>set('status',v)}><option value="active">Aktif</option><option value="inactive">Nonaktif</option></Select></Field>}{error&&<div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-700">{error}</div>}<div className="flex justify-end gap-2 border-t border-slate-100 pt-4"><Button type="button" variant="secondary" onClick={onClose}>Batal</Button><Button disabled={saving}>{saving?'Menyimpan…':'Simpan'}</Button></div></form></div></div>}
function Field({label,children}:{label:string;children:ReactNode}){return <label className="block"><span className="mb-1.5 block text-xs font-semibold text-slate-600">{label}</span>{children}</label>}
const Select=({value,onChange,children,required=false}:{value:any;onChange:(v:string)=>void;children:ReactNode;required?:boolean})=><select required={required} className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-blue-500" value={value??''} onChange={e=>onChange(e.target.value)}>{children}</select>
function fields(tab:Tab,f:any,set:(k:string,v:any)=>void,years:AcademicYear[],semesters:Semester[],majors:Major[],classes:ClassGroup[],subjects:Subject[],teachers:Teacher[],students:Student[],editing:boolean){
 if(tab==='years')return <><Field label="Nama Tahun Ajaran"><Input required value={f.name} onChange={e=>set('name',e.target.value)} placeholder="2026/2027"/></Field><div className="grid gap-3 sm:grid-cols-2"><Field label="Mulai"><Input type="date" required value={f.starts_on} onChange={e=>set('starts_on',e.target.value)}/></Field><Field label="Selesai"><Input type="date" required value={f.ends_on} onChange={e=>set('ends_on',e.target.value)}/></Field></div><Check label="Jadikan tahun ajaran aktif" value={f.is_active} onChange={v=>set('is_active',v)}/></>
 if(tab==='semesters')return <><Field label="Tahun Ajaran"><Select required value={f.academic_year_id} onChange={v=>set('academic_year_id',Number(v))}>{years.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field><div className="grid gap-3 sm:grid-cols-2"><Field label="Nama"><Input required value={f.name} onChange={e=>set('name',e.target.value)} placeholder="Ganjil"/></Field><Field label="Nomor"><Select required value={f.number} onChange={v=>set('number',Number(v))}><option value={1}>1</option><option value={2}>2</option></Select></Field></div><div className="grid gap-3 sm:grid-cols-2"><Field label="Mulai"><Input type="date" required value={f.starts_on} onChange={e=>set('starts_on',e.target.value)}/></Field><Field label="Selesai"><Input type="date" required value={f.ends_on} onChange={e=>set('ends_on',e.target.value)}/></Field></div><Check label="Jadikan semester aktif" value={f.is_active} onChange={v=>set('is_active',v)}/></>
 if(tab==='majors')return <><Field label="Kode"><Input required value={f.code} onChange={e=>set('code',e.target.value.toUpperCase())} placeholder="DKV"/></Field><Field label="Nama Jurusan"><Input required value={f.name} onChange={e=>set('name',e.target.value)}/></Field><Field label="Deskripsi"><textarea className="min-h-24 w-full rounded-xl border border-slate-200 p-3 text-sm outline-none focus:border-blue-500" value={f.description??''} onChange={e=>set('description',e.target.value)}/></Field><Check label="Aktif" value={f.is_active} onChange={v=>set('is_active',v)}/></>
 if(tab==='subjects')return <><div className="grid gap-3 sm:grid-cols-2"><Field label="Kode"><Input required value={f.code} onChange={e=>set('code',e.target.value.toUpperCase())}/></Field><Field label="Kategori"><Select value={f.category} onChange={v=>set('category',v)}><option value="kejuruan">Kejuruan</option><option value="umum">Umum</option><option value="muatan_lokal">Muatan Lokal</option></Select></Field></div><Field label="Nama Mata Pelajaran"><Input required value={f.name} onChange={e=>set('name',e.target.value)}/></Field><Check label="Aktif" value={f.is_active} onChange={v=>set('is_active',v)}/></>
 if(tab==='classes')return <><Field label="Nama Rombel"><Input required value={f.name} onChange={e=>set('name',e.target.value)} placeholder="XI DKV 1"/></Field><div className="grid gap-3 sm:grid-cols-2"><Field label="Tahun Ajaran"><Select required value={f.academic_year_id} onChange={v=>set('academic_year_id',Number(v))}>{years.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field><Field label="Jurusan"><Select value={f.major_id??''} onChange={v=>set('major_id',v?Number(v):null)}><option value="">Umum</option>{majors.map(x=><option key={x.id} value={x.id}>{x.code} — {x.name}</option>)}</Select></Field></div><div className="grid gap-3 sm:grid-cols-2"><Field label="Tingkat"><Input type="number" min="1" max="13" required value={f.grade_level} onChange={e=>set('grade_level',Number(e.target.value))}/></Field><Field label="Kapasitas"><Input type="number" min="1" max="100" required value={f.capacity} onChange={e=>set('capacity',Number(e.target.value))}/></Field></div><Field label="Wali Kelas"><Select value={f.homeroom_teacher_id??''} onChange={v=>set('homeroom_teacher_id',v?Number(v):null)}><option value="">Belum ditentukan</option>{teachers.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field><Check label="Aktif" value={f.is_active} onChange={v=>set('is_active',v)}/></>
 if(tab==='students')return <><Field label="Nama Lengkap"><Input required value={f.name} onChange={e=>set('name',e.target.value)}/></Field>{!editing&&<Field label="Username"><Input required value={f.username} onChange={e=>set('username',e.target.value)}/></Field>}<Field label="Email"><Input type="email" required value={f.email} onChange={e=>set('email',e.target.value)}/></Field><div className="grid gap-3 sm:grid-cols-2"><Field label="No. WhatsApp / HP Siswa"><Input value={f.phone??''} onChange={e=>set('phone',e.target.value)} placeholder="08xxxxxxxxxx"/></Field><Field label="No. WhatsApp / HP Orang Tua"><Input value={f.parent_phone??''} onChange={e=>set('parent_phone',e.target.value)} placeholder="08xxxxxxxxxx"/></Field></div><div className="grid gap-3 sm:grid-cols-2"><Field label="NIS"><Input required value={f.nis} onChange={e=>set('nis',e.target.value)}/></Field><Field label="NISN"><Input value={f.nisn??''} onChange={e=>set('nisn',e.target.value)}/></Field></div>{!editing&&<Field label="Password awal"><Input type="password" required minLength={10} value={f.password} onChange={e=>set('password',e.target.value)} placeholder="Minimal 10 karakter"/></Field>}</>
 if(tab==='teachers')return <><Field label="Nama Lengkap"><Input required value={f.name} onChange={e=>set('name',e.target.value)}/></Field>{!editing&&<Field label="Username"><Input required value={f.username} onChange={e=>set('username',e.target.value)}/></Field>}<Field label="Email"><Input type="email" required value={f.email} onChange={e=>set('email',e.target.value)}/></Field><div className="grid gap-3 sm:grid-cols-2"><Field label="NIP / NIK Pegawai"><Input value={f.employee_no??''} onChange={e=>set('employee_no',e.target.value)}/></Field><Field label="No. WhatsApp / HP Aktif"><Input value={f.phone??''} onChange={e=>set('phone',e.target.value)} placeholder="08xxxxxxxxxx"/></Field></div><Field label="Keahlian"><Input value={f.expertise??''} onChange={e=>set('expertise',e.target.value)}/></Field>{!editing&&<Field label="Password awal"><Input type="password" required minLength={10} value={f.password} onChange={e=>set('password',e.target.value)} placeholder="Minimal 10 karakter"/></Field>}</>
 if(tab==='enrollments')return <><Field label="Siswa"><Select required value={f.student_id} onChange={v=>set('student_id',Number(v))}>{students.map(x=><option key={x.id} value={x.id}>{x.name} — {x.student_profile?.nis??x.username}</option>)}</Select></Field><Field label="Kelas / Rombel"><Select required value={f.class_group_id} onChange={v=>set('class_group_id',Number(v))}>{classes.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field><Field label="Tanggal Masuk"><Input type="date" value={f.enrolled_at} onChange={e=>set('enrolled_at',e.target.value)}/></Field>{editing&&<Field label="Status Penempatan"><Select value={f.status} onChange={v=>set('status',v)}><option value="active">Aktif</option><option value="completed">Selesai / Lulus</option><option value="transferred">Pindah</option></Select></Field>}</>
 return <><Field label="Guru"><Select required value={f.teacher_id} onChange={v=>set('teacher_id',Number(v))}>{teachers.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field><Field label="Mata Pelajaran"><Select required value={f.subject_id} onChange={v=>set('subject_id',Number(v))}>{subjects.map(x=><option key={x.id} value={x.id}>{x.code} — {x.name}</option>)}</Select></Field><div className="grid gap-3 sm:grid-cols-2"><Field label="Kelas"><Select required value={f.class_group_id} onChange={v=>set('class_group_id',Number(v))}>{classes.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</Select></Field><Field label="Semester"><Select required value={f.semester_id} onChange={v=>set('semester_id',Number(v))}>{semesters.map(x=><option key={x.id} value={x.id}>{x.academic_year?.name} • {x.name}</option>)}</Select></Field></div><Field label="JP per Minggu"><Input type="number" min="1" max="20" required value={f.weekly_hours} onChange={e=>set('weekly_hours',Number(e.target.value))}/></Field></>
}
function Check({label,value,onChange}:{label:string;value:boolean;onChange:(v:boolean)=>void}){return <label className="flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" checked={Boolean(value)} onChange={e=>onChange(e.target.checked)} className="h-4 w-4"/>{label}</label>}
function defaults(tab:Tab,e:any,years:AcademicYear[],semesters:Semester[],majors:Major[],classes:ClassGroup[],subjects:Subject[],teachers:Teacher[],students:Student[]){if(e){if(tab==='students')return{name:e.name,email:e.email,nis:e.student_profile?.nis??'',nisn:e.student_profile?.nisn??'',gender:e.student_profile?.gender??'',phone:e.phone??e.student_profile?.phone??'',parent_name:e.student_profile?.parent_name??'',parent_phone:e.student_profile?.parent_phone??'',status:e.status};if(tab==='teachers')return{name:e.name,email:e.email,employee_no:e.teacher_profile?.employee_no??'',phone:e.phone??e.teacher_profile?.phone??'',expertise:e.teacher_profile?.expertise??'',status:e.status};if(tab==='enrollments')return{student_id:e.student_id??students[0]?.id??'',class_group_id:e.class_group_id??classes[0]?.id??'',enrolled_at:e.enrolled_at?String(e.enrolled_at).slice(0,10):'2026-07-13',status:e.status??'active'};if(tab==='assignments')return{teacher_id:e.teacher_id??teachers[0]?.id??'',subject_id:e.subject_id??subjects[0]?.id??'',class_group_id:e.class_group_id??classes[0]?.id??'',semester_id:e.semester_id??semesters[0]?.id??'',weekly_hours:e.weekly_hours??2};return{...e}}
 if(tab==='years')return{name:'2026/2027',starts_on:'2026-07-13',ends_on:'2027-06-25',is_active:false};if(tab==='semesters')return{academic_year_id:years[0]?.id??'',name:'Ganjil',number:1,starts_on:'2026-07-13',ends_on:'2026-12-18',is_active:false};if(tab==='majors')return{code:'',name:'',description:'',is_active:true};if(tab==='subjects')return{code:'',name:'',category:'kejuruan',description:'',is_active:true};if(tab==='classes')return{name:'',academic_year_id:years[0]?.id??'',major_id:majors[0]?.id??null,homeroom_teacher_id:null,grade_level:11,capacity:36,is_active:true};if(tab==='students')return{name:'',username:'',email:'',password:'',nis:'',nisn:'',gender:'L',phone:'',parent_name:'',parent_phone:''};if(tab==='teachers')return{name:'',username:'',email:'',password:'',employee_no:'',phone:'',expertise:''};if(tab==='enrollments')return{student_id:students[0]?.id??'',class_group_id:classes[0]?.id??'',enrolled_at:'2026-07-13',status:'active'};return{teacher_id:teachers[0]?.id??'',subject_id:subjects[0]?.id??'',class_group_id:classes[0]?.id??'',semester_id:semesters[0]?.id??'',weekly_hours:2}}
