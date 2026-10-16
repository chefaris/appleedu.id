import { GraduationCap } from 'lucide-react'
import { useTenant } from '@/TenantContext'

export function Brand({ compact = false }: { compact?: boolean }) {
  const { tenant } = useTenant()
  const schoolName = tenant?.name || tenant?.school_name || 'Pratama Kreatif Mandiri'

  return <div className="flex items-center gap-3">
    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-200">
      {tenant?.logo ? <img src={tenant.logo} alt={schoolName} className="h-8 w-8 rounded-lg object-cover" /> : <GraduationCap size={22} />}
    </div>
    {!compact && <div>
      <div className="text-[19px] font-bold tracking-[-.04em] text-slate-950">appleEdu</div>
      <div className="mt-0.5 text-[9px] font-semibold uppercase tracking-[.12em] text-slate-400">{schoolName}</div>
    </div>}
  </div>
}
