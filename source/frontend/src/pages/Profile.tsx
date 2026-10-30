import { useEffect, useState } from 'react'
import { KeyRound, LogOut, MessageCircle, Phone, Save, ShieldCheck } from 'lucide-react'
import { useNavigate } from 'react-router'
import AppShell from '@/components/layout/AppShell'
import { PageHeader } from '@/components/shared/PageHeader'
import { Badge, Button, Card, Input } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthContext'
import { ROLE_LABEL } from '@/features/auth/config'
import { classroomApi, type Classroom } from '@/features/classroom/api'
import { gradeApi, type StudentGradeSummary } from '@/features/grades/api'

export default function Profile() {
  const { user, logout, updateProfile } = useAuth()
  const navigate = useNavigate()
  const [classes, setClasses] = useState<Classroom[]>([])
  const [grades, setGrades] = useState<StudentGradeSummary[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState(user?.name ?? '')
  const [email, setEmail] = useState(user?.email ?? '')
  const [phone, setPhone] = useState(user?.phone ?? '')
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
    setPhone(user.phone ?? '')
  }, [user?.name, user?.email, user?.phone])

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
        phone?: string
        current_password?: string
        password?: string
        password_confirmation?: string
      } = { name: name.trim(), email: email.trim(), phone: phone.trim() }
      if (newPassword) {
        payload.current_password = currentPassword
        payload.password = newPassword
        payload.password_confirmation = passwordConfirmation
      }
      const updatedUser = await updateProfile(payload)
      setName(updatedUser.name)
      setEmail(updatedUser.email)
      setPhone(updatedUser.phone ?? '')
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
        <Card className="p-6 text-center">
          <div className="mx-auto grid h-20 w-20 place-items-center rounded-[22px] bg-slate-950 text-xl font-bold text-white">{user.initials}</div>
          <h2 className="mt-4 text-xl font-semibold">{user.name}</h2>
          <p className="mt-1 text-xs text-slate-500">{user.subtitle}</p>
          <p className="mt-1 text-[11px] text-slate-400">{user.email}</p>
          {user.phone ? (
            <a
              href={user.whatsapp_url ?? `https://wa.me/${user.phone.replace(/[^0-9]/g, '').replace(/^0/, '62')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
              title="Hubungi via WhatsApp"
            >
              <MessageCircle size={13} className="text-emerald-600" />
              <span>{user.phone}</span>
            </a>
          ) : (
            <p className="mt-1 text-[11px] text-slate-400">Belum ada nomor WhatsApp</p>
          )}
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Badge tone="green">Akun aktif</Badge>
            <Badge>{roleLabel}</Badge>
          </div>

          {isStudent ? (
            <>
              {error && <p role="status" className="mt-4 text-left text-xs text-amber-700">{error}</p>}
              <div className="mt-6 grid grid-cols-2 gap-2 border-t border-slate-100 pt-5">
                <ProfileMetric label="Progres materi" value={loading ? '—' : `${materialCount ? Math.round((completedCount / materialCount) * 100) : 0}%`} />
                <ProfileMetric label="Rata-rata nilai final" value={loading ? '—' : averageScore == null ? '—' : averageScore.toFixed(1)} />
              </div>
            </>
          ) : (
            <div className="mt-6 rounded-xl border border-slate-100 bg-slate-50 p-4 text-left">
              <p className="text-[10px] font-bold uppercase tracking-[.12em] text-slate-400">Workspace</p>
              <p className="mt-2 text-sm font-semibold text-slate-800">{user.school}</p>
              <p className="mt-1 text-xs text-slate-500">Role aktif: {roleLabel}</p>
            </div>
          )}

          <Button variant="secondary" className="mt-5 w-full text-red-600 hover:bg-red-50" onClick={signOut}>
            <LogOut size={16} />Keluar dari appleEdu
          </Button>
        </Card>

        <Card className="p-5 sm:p-6">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-700"><ShieldCheck size={18} /></div>
            <div><p className="text-[10px] font-bold uppercase tracking-[.14em] text-slate-400">Akun & keamanan</p><h2 className="mt-1 text-base font-semibold">Edit profil</h2></div>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-500">Perubahan profil berlaku di semua portal. Password hanya diubah jika kolom password baru diisi.</p>
          <form onSubmit={event => void saveProfile(event)} className="mt-5 space-y-4">
            <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Nama lengkap</span><Input value={name} onChange={event => setName(event.target.value)} autoComplete="name" maxLength={150} required /></label>
            <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Email</span><Input type="email" value={email} onChange={event => setEmail(event.target.value)} autoComplete="email" maxLength={255} required /></label>
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-slate-700">Nomor HP / WhatsApp Aktif</span>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Phone size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                  <Input
                    type="tel"
                    value={phone}
                    onChange={event => setPhone(event.target.value)}
                    placeholder="Contoh: 081234567890"
                    maxLength={30}
                    className="pl-9"
                  />
                </div>
                {user.phone && (
                  <a
                    href={user.whatsapp_url ?? `https://wa.me/${user.phone.replace(/[^0-9]/g, '').replace(/^0/, '62')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100"
                    title="Uji chat WhatsApp"
                  >
                    <MessageCircle size={15} /> WhatsApp
                  </a>
                )}
              </div>
              <span className="mt-1 block text-[11px] text-slate-400">Nomor HP ini aktif untuk komunikasi sekolah dan dapat langsung dihubungi melalui tautan WhatsApp.</span>
            </label>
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
