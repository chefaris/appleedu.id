import { AlertTriangle, Mail } from 'lucide-react'
import { useTenant } from '@/TenantContext'

export function TenantSuspendedScreen() {
  const { tenant } = useTenant()

  return <div className="grid min-h-screen place-items-center bg-slate-950 px-4 py-10 text-white">
    <div className="w-full max-w-xl rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl backdrop-blur-sm">
      <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[.12em] text-amber-200">
        <AlertTriangle size={14} />
        Status lisensi dibatasi
      </div>

      <h1 className="text-3xl font-bold tracking-[-0.04em] text-white">Akses {tenant?.name ?? 'sekolah'} saat ini ditangguhkan</h1>
      <p className="mt-4 text-sm leading-7 text-slate-300">
        Langganan sekolah Anda sedang tidak aktif atau sedang dalam masa grace period. Silakan hubungi tim billing appleEdu untuk memperbarui lisensi dan mengaktifkan kembali akses pengguna.
      </p>

      <div className="mt-6 rounded-2xl border border-slate-700 bg-slate-900/70 p-4 text-sm text-slate-100">
        <div className="flex items-center gap-3">
          <Mail size={16} className="text-blue-300" />
          <a href="mailto:billing@appleedu.id" className="font-medium text-blue-300 hover:text-blue-200">
            billing@appleedu.id
          </a>
        </div>
      </div>

      <p className="mt-5 text-xs uppercase tracking-[.14em] text-slate-400">appleEdu Multi-tenant SaaS</p>
    </div>
  </div>
}
