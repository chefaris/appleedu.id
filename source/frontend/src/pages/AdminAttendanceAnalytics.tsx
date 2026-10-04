import { useEffect, useState } from 'react'
import { AlertTriangle, CalendarCheck2, Clock3, ShieldAlert, UserCheck, UsersRound } from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import { Card } from '@/components/ui'
import { apiRequest } from '@/lib/api/client'

type Summary = { records:number; present:number; late:number; sick:number; permission:number; absent:number; dispensation:number }
type Item = { id:number; title:string; status:string; opens_at:string; records_count:number; classroom?:{title:string;teaching_assignment?:{class_group?:{name:string};subject?:{name:string}}} }
type Payload = { today:Summary; month:Summary; sessions_total:number; latest_sessions:Item[] }
type Data<T> = { data:T }

export default function AdminAttendanceAnalytics() {
  const [data,setData]=useState<Payload|null>(null)
  const [loading,setLoading]=useState(true)
  const [error,setError]=useState('')

  useEffect(()=>{
    let active=true
    apiRequest<Data<Payload>>('/admin/academic/attendance-analytics')
      .then(response=>{if(active)setData(response.data)})
      .catch(cause=>{if(active)setError(cause instanceof Error?cause.message:'Gagal memuat analitik kehadiran.')})
      .finally(()=>{if(active)setLoading(false)})
    return()=>{active=false}
  },[])

  if(loading)return <AppShell title="Kehadiran"><Card className="h-64 animate-pulse"/></AppShell>
  if(!data)return <AppShell title="Kehadiran"><Card className="p-6"><p role="alert" className="text-sm text-red-700">{error||'Data analitik kehadiran tidak tersedia.'}</p></Card></AppShell>

  const today=data.today
  const presence=today.records?Math.round(((today.present+today.late)/today.records)*100):0
  const monthly:[string,number,string][]=[['Hadir',data.month.present,'text-emerald-600'],['Terlambat',data.month.late,'text-amber-600'],['Sakit',data.month.sick,'text-sky-600'],['Izin',data.month.permission,'text-violet-600'],['Alpa',data.month.absent,'text-red-600'],['Dispensasi',data.month.dispensation,'text-slate-600']]

  return <AppShell title="Kehadiran">
    <div><p className="text-xs font-bold uppercase tracking-[.14em] text-blue-600">Presensi sekolah</p><h2 className="mt-1 text-2xl font-semibold">Analitik Kehadiran</h2><p className="mt-1 text-sm text-slate-500">Ringkasan sesi dan status kehadiran Pratama Kreatif Mandiri.</p></div>
    {error&&<div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>}
    <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
      <Metric icon={<CalendarCheck2/>} value={data.sessions_total} label="Total sesi"/>
      <Metric icon={<UsersRound/>} value={today.records} label="Record hari ini"/>
      <Metric icon={<UserCheck/>} value={`${presence}%`} label="Kehadiran hari ini"/>
      <Metric icon={<Clock3/>} value={today.late} label="Terlambat"/>
      <Metric icon={<ShieldAlert/>} value={today.absent} label="Alpa"/>
    </div>
    <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_360px]">
      <Card className="overflow-hidden p-0"><div className="border-b border-slate-100 px-5 py-4"><b>Sesi terbaru</b></div>
        {data.latest_sessions.length?data.latest_sessions.map(session=><div key={session.id} className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 last:border-0"><div><b className="text-sm">{session.title}</b><p className="mt-1 text-xs text-slate-500">{session.classroom?.teaching_assignment?.class_group?.name??session.classroom?.title??'Kelas'} • {new Date(session.opens_at).toLocaleString('id-ID')}</p></div><div className="text-right"><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-bold">{session.status.toUpperCase()}</span><p className="mt-1 text-xs text-slate-400">{session.records_count} record</p></div></div>)
          :<div className="p-8 text-center text-sm text-slate-500">Belum ada sesi presensi.</div>}
      </Card>
      <Card className="p-5"><h3 className="font-semibold">Bulan berjalan</h3><div className="mt-5 space-y-3 text-sm">{monthly.map(([label,value,color])=><div key={label} className="flex items-center justify-between"><span className="text-slate-500">{label}</span><b className={color}>{value}</b></div>)}</div></Card>
    </div>
  </AppShell>
}

function Metric({icon,value,label}:{icon:React.ReactNode;value:number|string;label:string}) {
  return <Card className="p-4"><div className="text-blue-600 [&>svg]:h-[18px] [&>svg]:w-[18px]">{icon}</div><div className="mt-3 text-2xl font-semibold">{value}</div><p className="text-xs text-slate-500">{label}</p></Card>
}
