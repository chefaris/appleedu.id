import { useEffect, useState } from 'react'
import { KeyRound, LogOut, Save, ShieldCheck } from 'lucide-react'
import { useNavigate } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge, Button, Card, Input } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthContext'
import { ROLE_LABEL } from '@/features/auth/config'
import { classroomApi, type Classroom } from '@/features/classroom/api'
import { gradeApi, type StudentGradeSummary } from '@/features/grades/api'
import { PhotoUploadInput } from '@/components/shared/PhotoUploadInput'
import { WhatsAppGatewaySettingsCard } from '@/features/whatsapp/WhatsAppGatewaySettingsCard'

export default function Profile() {
  const { user, logout, updateProfile } = useAuth()
  const navigate = useNavigate()
  const [classes, setClasses] = useState<Classroom[]>([])
  const [grades, setGrades] = useState<StudentGradeSummary[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState(user?.name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [avatarUrl, setAvatarUrl] = useState<string | null>(user?.avatar_url ?? null)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [saving, setSaving] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [profileMessage, setProfileMessage] = useState('')
  const isStudent = user?.role === 'student'
  const roleLabel = user ? ROLE_LABEL[user.role] : ''

  useEffect(() => {
    if (!user) return
    setName(user.name)
    setEmail(user.email)
    setAvatarUrl(user.avatar_url ?? null)
  }, [user?.name, user?.email, user?.avatar_url])

  useEffect(() => {
    if (!isStudent) return

    let active = true
    setLoading(true)
    Promise.allSettled([classroomApi.student.list(), gradeApi.student.list()])
      .then(([classroomResult, gradeResult]) => {
        if (!active) return
        const errors: string[] = []
        if (classroomResult.status === 'fulfilled') setClasses(classroomResult.value.data)
        else errors.push('progres kelas')
        if (gradeResult.status === 'fulfilled') setGrades(gradeResult.value.data)
        else errors.push('nilai')
        if (errors.length) setError(`Data ${errors.join(' dan ')} belum dapat dimuat.`)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [isStudent])

  if (!user) return null

  const materialCount = classes.reduce((total, classroom) => total + (classroom.materials_count ?? 0), 0)
  const completedCount = classes.reduce((total, classroom) => total + (classroom.completed_materials_count ?? 0), 0)
  const publishedScores = grades.flatMap(grade => grade.published && grade.final_grade ? [grade.final_grade.final_score] : [])
  const averageScore = publishedScores.length
    ? publishedScores.reduce((total, score) => total + score, 0) / publishedScores.length
    : null

  async function signOut() {
    await logout()
    navigate('/login', { replace: true })
  }

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setProfileError('')
    setProfileMessage('')
    try {
      const payload: {
        name: string
        email: string
        avatar_url?: string | null
        current_password?: string
        password?: string
        password_confirmation?: string
      } = { name: name.trim(), email: email.trim(), avatar_url: avatarUrl }
      if (newPassword) {
        payload.current_password = currentPassword
        payload.password = newPassword
        payload.password_confirmation = passwordConfirmation
      }
      const updatedUser = await updateProfile(payload)
      setName(updatedUser.name)
      setEmail(updatedUser.email)
      setAvatarUrl(updatedUser.avatar_url ?? null)
      setCurrentPassword('')
      setNewPassword('')
      setPasswordConfirmation('')
      setProfileMessage('Profil berhasil diperbarui.')
    } catch (cause) {
      setProfileError(cause instanceof Error ? cause.message : 'Profil belum dapat diperbarui.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AppShell title="Profil Saya">
      <PageHeader
        eyebrow="Akun & preferensi"
        title="Profil saya"
        description="Informasi akun dan preferensi penggunaan appleEdu."
      />
      <div className="grid gap-5 xl:grid-cols-[330px_minmax(0,1fr)]">
        <div className="dashboard-grid relative overflow-hidden rounded-[24px] border border-slate-800 bg-[#0D1B36] p-6 text-center text-white shadow-xl shadow-slate-950/15">
          {/* Subtle background ambient glow & rings like login page */}
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full border-[34px] border-blue-500/[.09]" />
          <div className="pointer-events-none absolute -left-12 -bottom-12 h-44 w-44 rounded-full bg-blue-600/[.12] blur-xl" />

          <div className="relative z-10">
            {avatarUrl || user.avatar_url ? (
              <div className="relative mx-auto h-24 w-24 overflow-hidden rounded-[24px] border-2 border-white/20 shadow-xl ring-4 ring-white/10">
                <img
                  src={avatarUrl || user.avatar_url || ''}
                  alt={user.name}
                  className="h-full w-full object-cover aspect-square"
                />
              </div>
            ) : (
              <div className="relative mx-auto grid h-20 w-20 place-items-center rounded-[22px] bg-gradient-to-br from-blue-600 to-indigo-700 text-xl font-extrabold text-white shadow-xl ring-4 ring-white/10">
                {user.initials}
              </div>
            )}
            <h2 className="mt-4 text-xl font-bold tracking-tight text-white">{user.name}</h2>
            <p className="mt-1 text-xs font-medium text-blue-200/90">{user.subtitle}</p>
            <p className="mt-1 text-[11px] font-mono text-slate-300">{user.email}</p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-[10px] font-semibold text-emerald-300 shadow-2xs">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Akun aktif
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-blue-400/30 bg-blue-500/20 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-blue-200 shadow-2xs">
                {roleLabel}
              </span>
            </div>

            {isStudent ? (
              <>
                {error && <p role="status" className="mt-4 text-left text-xs text-amber-300">{error}</p>}
                <div className="mt-6 grid grid-cols-2 gap-2 border-t border-white/10 pt-5">
                  <div className="rounded-2xl border border-white/10 bg-white/[.05] p-3 text-left">
                    <b className="text-xl font-bold text-white tracking-tight">{loading ? '—' : `${materialCount ? Math.round((completedCount / materialCount) * 100) : 0}%`}</b>
                    <span className="mt-1 block text-[10px] text-slate-400">Progres materi</span>
                  </div>
                  <div className="rounded-2xl border border-white/10 bg-white/[.05] p-3 text-left">
                    <b className="text-xl font-bold text-white tracking-tight">{loading ? '—' : averageScore == null ? '—' : averageScore.toFixed(1)}</b>
                    <span className="mt-1 block text-[10px] text-slate-400">Rata-rata nilai final</span>
                  </div>
                </div>
              </>
            ) : (
              <div className="mt-6 rounded-2xl border border-white/10 bg-white/[.06] p-4 text-left backdrop-blur-xs">
                <p className="text-[10px] font-bold uppercase tracking-[.14em] text-blue-300/80">Workspace</p>
                <p className="mt-1.5 text-sm font-semibold text-white">{user.school}</p>
                <p className="mt-0.5 text-xs text-slate-300">Role aktif: {roleLabel}</p>
              </div>
            )}

            <button
              type="button"
              className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-red-500/25 bg-red-500/10 px-4 py-2.5 text-xs font-semibold text-red-300 transition-colors hover:bg-red-500/20 hover:text-red-200"
              onClick={signOut}
            >
              <LogOut size={15} />
              <span>Keluar dari appleEdu</span>
            </button>
          </div>
        </div>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><ShieldCheck size={18} /></div>
            <div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Akun & keamanan</p><h2 className="mt-1 text-base font-semibold">Edit profil</h2></div>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-500">Perubahan profil berlaku di semua portal. Password hanya diubah jika kolom password baru diisi.</p>
          <form onSubmit={event => void saveProfile(event)} className="mt-5 space-y-4">
            <PhotoUploadInput
              label="Foto Profil"
              helperText="Format JPG/PNG/WebP, rasio 1:1 (persegi), maksimal 200 KB."
              value={avatarUrl}
              onChange={setAvatarUrl}
            />
            <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Nama lengkap</span><Input value={name} onChange={event => setName(event.target.value)} autoComplete="name" maxLength={150} required /></label>
            <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Email</span><Input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" maxLength={255} required /></label>
            <div className="border-t border-slate-100 pt-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-slate-800"><KeyRound size={15} />Ubah password (opsional)</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">Masukkan password saat ini dan password baru minimal 10 karakter.</p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block sm:col-span-2"><span className="mb-2 block text-xs font-semibold text-slate-700">Password saat ini</span><Input type="password" value={currentPassword} onChange={event => setCurrentPassword(event.target.value)} autoComplete="current-password" required={Boolean(newPassword)} /></label>
                <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Password baru</span><Input type="password" value={newPassword} onChange={event => setNewPassword(event.target.value)} autoComplete="new-password" minLength={10} /></label>
                <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Konfirmasi password baru</span><Input type="password" value={passwordConfirmation} onChange={event => setPasswordConfirmation(event.target.value)} autoComplete="new-password" minLength={10} required={Boolean(newPassword)} /></label>
              </div>
            </div>
            {profileError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs leading-5 text-red-700">{profileError}</p>}
            {profileMessage && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs leading-5 text-emerald-800">{profileMessage}</p>}
            <Button type="submit" disabled={saving || !name.trim() || !email.trim() || (Boolean(newPassword) && (!currentPassword || newPassword.length < 10 || newPassword !== passwordConfirmation))}>
              <Save size={16} />{saving ? 'Menyimpan...' : 'Simpan perubahan'}
            </Button>
          </form>
        </Card>
      </div>

      {user.role === 'admin' && (
        <div className="mt-6">
          <WhatsAppGatewaySettingsCard />
        </div>
      )}
    </AppShell>
  )
}

function ProfileMetric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <b className="text-lg text-slate-900">{value}</b>
      <span className="mt-1 block text-[10px] text-slate-400">{label}</span>
    </div>
  )
}
