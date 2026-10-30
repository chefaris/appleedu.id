import { useEffect, useState } from 'react'
import { AlertCircle, ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole, Mail, Sparkles } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router'
import { motion } from 'motion/react'
import { Brand } from '@/components/shared/Brand'
import { Button, Card, Input } from '@/components/ui'
import { useAuth } from '@/features/auth/AuthContext'
import { apiRequest, ensureCsrfCookie } from '@/lib/api/client'
import { homeForRole } from '@/features/auth/config'
import { useTenant } from '@/TenantContext'

type SchoolSummary = {
  active_classes: number
  average_grade: number | null
  activity_completion: number | null
  active_students: number
}

export default function Login({ portal }: { portal: 'tenant' | 'superadmin' }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { login, logout } = useAuth()
  const { tenant } = useTenant()
  const isSuperAdminPortal = portal === 'superadmin'
  const brandName = isSuperAdminPortal
    ? 'appleEdu SaaS'
    : tenant?.name || tenant?.school_name || 'Pratama Kreatif Mandiri'
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [schoolSummary, setSchoolSummary] = useState<SchoolSummary | null>(null)
  const [summaryUnavailable, setSummaryUnavailable] = useState(false)

  useEffect(() => {
    // Warm the session-based authentication cookie while the user is typing.
    void ensureCsrfCookie().catch(() => undefined)
    let active = true
    if (!isSuperAdminPortal) {
      void apiRequest<{ data: SchoolSummary }>('/public/school-summary')
        .then(response => {
          if (active) setSchoolSummary(response.data)
        })
        .catch(() => {
          if (active) setSummaryUnavailable(true)
        })
    }
    return () => {
      active = false
    }
  }, [isSuperAdminPortal])

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      const user = await login({ identifier, password })
      if ((isSuperAdminPortal && user.role !== 'superadmin') || (!isSuperAdminPortal && user.role === 'superadmin')) {
        await logout()
        throw new Error('Akun ini tidak dapat digunakan pada portal yang sedang dibuka.')
      }

      const requested = (location.state as { from?: string } | null)?.from
      const defaultHome = homeForRole(user.role)
      navigate(
        requested && requested !== '/login' && requested !== '/superadmin/login' ? requested : defaultHome,
        { replace: true },
      )
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Login gagal. Silakan coba kembali.')
    } finally {
      setLoading(false)
    }
  }

  return <div className="min-h-screen bg-[#F6F8FB] p-3 sm:p-5">
    <div className="mx-auto grid min-h-[calc(100vh-24px)] max-w-[1500px] overflow-hidden rounded-[24px] border border-slate-200 bg-white shadow-[0_24px_80px_rgba(15,23,42,.08)] lg:grid-cols-[1.15fr_.85fr]">
      <section className="dashboard-grid relative hidden overflow-hidden bg-[#0D1B36] p-10 text-white lg:flex lg:flex-col">
        <div className="absolute -right-20 -top-24 h-96 w-96 rounded-full border-[54px] border-blue-500/[.08]" />
        <div className="relative"><div className="inline-flex items-center gap-3 rounded-2xl bg-white p-3 pr-4 text-slate-950"><Brand /></div></div>
        <div className="relative my-auto max-w-[650px]"><div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[.06] px-3 py-1.5 text-xs font-semibold text-blue-200"><Sparkles size={14} />{isSuperAdminPortal ? 'Administration workspace' : 'Learning workspace generasi baru'}</div><h1 className="mt-6 max-w-[620px] text-5xl font-semibold leading-[1.08] tracking-[-.05em]">{isSuperAdminPortal ? 'Kelola layanan appleEdu dengan aman dan terpusat.' : 'Belajar lebih terarah. Berkembang tanpa kehilangan fokus.'}</h1><p className="mt-5 max-w-xl text-base leading-7 text-slate-300">{isSuperAdminPortal ? 'Portal khusus administrator pusat untuk mengelola tenant, paket, dan layanan sekolah.' : 'appleEdu menyatukan kelas, materi, tugas, nilai, dan kalender belajar dalam satu pengalaman yang tenang dan terstruktur.'}</p>{!isSuperAdminPortal && <div className="mt-8 grid max-w-3xl grid-cols-2 gap-3 md:grid-cols-4">{[
          [schoolSummary ? String(schoolSummary.active_classes) : '—', 'Kelas aktif'],
          [schoolSummary?.average_grade == null ? '—' : schoolSummary.average_grade.toFixed(1), 'Rata-rata nilai'],
          [schoolSummary?.activity_completion == null ? '—' : `${schoolSummary.activity_completion}%`, 'Aktivitas selesai'],
          [schoolSummary ? String(schoolSummary.active_students) : '—', 'Siswa aktif'],
        ].map(([value, label]) => <div key={label} className="rounded-2xl border border-white/10 bg-white/[.05] p-3 sm:p-4"><b className="text-xl tracking-tight sm:text-2xl">{value}</b><span className="mt-1 block text-xs text-slate-400">{label}</span></div>)}</div>}{!isSuperAdminPortal && summaryUnavailable && <p role="status" className="mt-2 text-xs text-slate-400">Statistik sekolah belum dapat dimuat.</p>}</div>
        <div className="relative flex items-center gap-3 text-xs text-slate-400"><CheckCircle2 size={15} className="text-emerald-400" />Protected routes • role based • PWA ready</div>
      </section>

      <section className="flex items-center justify-center p-5 sm:p-8 lg:p-12">
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-[430px]">
          <div className="mb-8 lg:hidden"><Brand /></div>
          <p className="text-[11px] font-bold uppercase tracking-[.15em] text-blue-700">{isSuperAdminPortal ? 'Portal administrator pusat' : brandName}</p><h2 className="mt-2 text-3xl font-bold tracking-[-.04em] text-slate-950">{isSuperAdminPortal ? 'Masuk ke Portal Superadmin' : 'Masuk ke portal sekolah'}</h2><p className="mt-2 text-sm leading-6 text-slate-500">{isSuperAdminPortal ? 'Gunakan akun superadmin untuk mengelola tenant dan layanan appleEdu.' : 'Gunakan email atau username akun sekolah untuk melanjutkan aktivitas belajar.'}</p>

          <form onSubmit={submit} className="mt-6 space-y-4">
            <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Email atau username</span><div className="relative"><Mail size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><Input className="pl-10" value={identifier} onChange={(e)=>setIdentifier(e.target.value)} autoComplete="username" /></div></label>
            <label className="block"><span className="mb-2 block text-xs font-semibold text-slate-700">Password</span><div className="relative"><LockKeyhole size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" /><Input className="pl-10 pr-10" type={show?'text':'password'} value={password} onChange={(e)=>setPassword(e.target.value)} autoComplete="current-password" /><button type="button" onClick={()=>setShow(v=>!v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">{show?<EyeOff size={16}/>:<Eye size={16}/>}</button></div></label>
            {error && <div className="flex gap-2 rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-xs leading-5 text-red-700"><AlertCircle size={16} className="mt-0.5 shrink-0" />{error}</div>}
            <Button type="submit" size="lg" className="w-full" disabled={loading}>{loading?'Memverifikasi akun...':<>Masuk ke workspace<ArrowRight size={16}/></>}</Button>
          </form>

          <div className="mt-4 text-right">
            {!isSuperAdminPortal && <Link to="/forgot-password" className="text-xs font-semibold text-blue-700 hover:text-blue-800">Lupa password?</Link>}
          </div>
          <Card className="mt-6 bg-slate-50 p-4 shadow-none">
            <p className="text-xs leading-5 text-slate-500">{isSuperAdminPortal ? 'Portal ini hanya menerima akun superadmin appleEdu.' : 'Setelah masuk, Anda akan diarahkan otomatis ke dashboard sesuai peran akun sekolah.'}</p>
            {window.location.hostname.endsWith('localhost') && (
              <div className="mt-3 border-t border-slate-200/80 pt-2.5">
                <p className="text-[11px] text-slate-400">Mode Lokal (Dev):</p>
                {isSuperAdminPortal ? (
                  <a href={`http://pratama.localhost:${window.location.port || '5173'}`} className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline">
                    Buka Portal Sekolah Pratama (Admin, Guru, Siswa) &rarr;
                  </a>
                ) : (
                  <a href={`http://localhost:${window.location.port || '5173'}`} className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:underline">
                    Buka Portal Superadmin (Pusat SaaS) &rarr;
                  </a>
                )}
              </div>
            )}
          </Card>
        </motion.div>
      </section>
    </div>
    <footer className="mx-auto max-w-[1500px] py-4 text-center text-xs text-slate-400">© appleEdu - {brandName}</footer>
  </div>
}
