import { useEffect, useState } from 'react'
import { CheckCircle2, ExternalLink, Eye, EyeOff, HelpCircle, MessageSquareShare, QrCode, Save, ShieldAlert, Sparkles } from 'lucide-react'
import { Badge, Button, Card, Input } from '@/components/ui'
import { whatsappApi, type WhatsAppOptionsResponse } from './api'

interface Props {
  onSaved?: () => void
  isModal?: boolean
}

export function WhatsAppGatewaySettingsCard({ onSaved, isModal = false }: Props) {
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [successMsg, setSuccessMsg] = useState('')
  const [errorMsg, setErrorMsg] = useState('')
  const [showToken, setShowToken] = useState(false)

  const [provider, setProvider] = useState<'manual_direct' | 'fonnte' | 'wablas' | 'custom'>('manual_direct')
  const [token, setToken] = useState('')
  const [endpoint, setEndpoint] = useState('')
  const [hasExistingToken, setHasExistingToken] = useState(false)
  const [tokenPreview, setTokenPreview] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    whatsappApi
      .getOptions()
      .then((res) => {
        if (!active) return
        const s = res.school
        setProvider((s.whatsapp_gateway_provider as any) || 'manual_direct')
        setHasExistingToken(s.has_token)
        setTokenPreview(s.token_preview ?? null)
        setEndpoint(s.whatsapp_gateway_endpoint ?? '')
      })
      .catch((err) => {
        console.error('Failed to load WhatsApp gateway config:', err)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setErrorMsg('')
    setSuccessMsg('')

    try {
      if (provider !== 'manual_direct' && !token.trim() && !hasExistingToken) {
        throw new Error('API Token wajib diisi jika memilih Gateway Otomatis (Fonnte/Wablas/Custom).')
      }

      await whatsappApi.updateSettings({
        provider,
        token: token.trim() ? token.trim() : undefined,
        endpoint: endpoint.trim() ? endpoint.trim() : undefined,
      })

      setSuccessMsg('Konfigurasi WhatsApp Gateway berhasil disimpan dan diaktifkan!')
      if (token.trim()) {
        setHasExistingToken(true)
        setTokenPreview(token.length > 8 ? token.slice(0, 4) + '••••••••' + token.slice(-4) : '••••••••')
        setToken('')
      }
      onSaved?.()
      setTimeout(() => setSuccessMsg(''), 4000)
    } catch (err: any) {
      setErrorMsg(err?.message || 'Gagal menyimpan konfigurasi WhatsApp Gateway.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <Card className="p-6 animate-pulse bg-slate-100 h-64" />
  }

  const isAutoGatewayActive = provider !== 'manual_direct' && hasExistingToken

  return (
    <Card className="p-5 sm:p-6 border-slate-200 shadow-2xs space-y-5 bg-white">
      {/* Header Card */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-start gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-emerald-50 text-emerald-700">
            <MessageSquareShare size={20} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-bold text-slate-900">
                Konfigurasi WhatsApp Gateway Resmi Sekolah
              </h3>
              <Badge tone={isAutoGatewayActive ? 'green' : 'slate'} className="font-semibold text-[10px] uppercase">
                {isAutoGatewayActive ? 'Gateway Aktif' : 'Mode Langsung'}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-slate-500 leading-relaxed max-w-2xl">
              Hubungkan WhatsApp resmi sekolah/tata usaha untuk mengirimkan notifikasi absensi, pengingat tugas, dan pengumuman kesiswaan secara otomatis ke wali murid.
            </p>
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          <ShieldAlert size={16} className="text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Form Konfigurasi */}
      <form onSubmit={handleSave} className="space-y-4">
        {/* Pilihan Metode Provider */}
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1.5">
            Pilih Provider / Metode Pengiriman WhatsApp
          </label>
          <select
            value={provider}
            onChange={(e) => setProvider(e.target.value as any)}
            className="w-full rounded-xl border border-slate-200 bg-white p-2.5 text-xs font-medium cursor-pointer shadow-2xs focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 focus:outline-hidden"
          >
            <option value="manual_direct">
              Mode Langsung (1-Click WhatsApp / wa.me) — Gratis tanpa biaya gateway & tanpa setup server
            </option>
            <option value="fonnte">
              Fonnte Gateway (Rekomendasi Indonesia — api.fonnte.com) — Sekali klik terkirim otomatis
            </option>
            <option value="wablas">
              Wablas Gateway (jakarta.wablas.com) — Server pengiriman WhatsApp massal
            </option>
            <option value="custom">
              Custom WhatsApp Gateway (API Server Mandiri Sekolah)
            </option>
          </select>
          <p className="mt-1 text-[11px] text-slate-500">
            {provider === 'manual_direct'
              ? 'Sistem akan membuat tautan resmi WhatsApp Web/App sehingga guru tinggal klik "Buka WA" tanpa perlu langganan server API.'
              : 'Pesan akan ditembakkan langsung dari server appleEdu ke nomor wali murid secara instan di latar belakang.'}
          </p>
        </div>

        {/* Input Token API jika memilih gateway otomatis */}
        {provider !== 'manual_direct' && (
          <div className="space-y-4 rounded-xl border border-emerald-200/80 bg-emerald-50/30 p-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-bold text-slate-800">
                  API Token / Device Key ({provider.toUpperCase()})
                </label>
                {hasExistingToken && tokenPreview && (
                  <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-100/70 px-2 py-0.5 rounded">
                    Token tersimpan: {tokenPreview}
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  type={showToken ? 'text' : 'password'}
                  value={token}
                  onChange={(e) => setToken(e.target.value)}
                  placeholder={
                    hasExistingToken
                      ? 'Ketik token baru jika ingin mengganti token lama...'
                      : 'Tempelkan token API dari dashboard gateway di sini...'
                  }
                  className="input pr-10 text-xs font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowToken(!showToken)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showToken ? <EyeOff size={15} /> : <Eye size={15} />}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Token diperoleh dari akun penyedia gateway Anda setelah nomor WhatsApp resmi sekolah dihubungkan.
              </p>
            </div>

            {/* Custom / Wablas Endpoint */}
            {(provider === 'custom' || provider === 'wablas') && (
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1.5">
                  Endpoint URL Server API {provider === 'wablas' ? '(Opsional)' : '(Wajib)'}
                </label>
                <input
                  type="url"
                  value={endpoint}
                  onChange={(e) => setEndpoint(e.target.value)}
                  placeholder={
                    provider === 'wablas'
                      ? 'https://jakarta.wablas.com/api/send-message'
                      : 'https://wa-server.sekolah.sch.id/api/send'
                  }
                  className="input text-xs font-mono"
                />
              </div>
            )}
          </div>
        )}

        {/* Panduan Singkat 4 Langkah */}
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-700 space-y-2">
          <p className="font-bold text-slate-900 flex items-center gap-1.5 text-xs">
            <QrCode size={15} className="text-emerald-600" />
            Cara Cepat Menghubungkan WhatsApp Resmi Sekolah (Contoh: Fonnte):
          </p>
          <ol className="list-decimal pl-4 space-y-1 text-[11px] text-slate-600 leading-relaxed">
            <li>
              Buka dan daftar akun di penyedia gateway, misalnya{' '}
              <a href="https://fonnte.com" target="_blank" rel="noreferrer" className="text-blue-600 hover:underline inline-flex items-center gap-0.5 font-semibold">
                fonnte.com <ExternalLink size={10} />
              </a>.
            </li>
            <li>
              Di dashboard Fonnte, tambahkan Device baru lalu lakukan <strong>Scan QR Code</strong> menggunakan nomor WhatsApp resmi sekolah/TU.
            </li>
            <li>
              Salin <strong>API Token / Device Token</strong> yang muncul di menu Device Fonnte.
            </li>
            <li>
              Pilih provider <strong>Fonnte Gateway</strong> di atas, tempelkan Token pada kolom input, lalu klik <strong>Simpan Pengaturan Gateway</strong>.
            </li>
          </ol>
        </div>

        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            disabled={saving}
            className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs gap-1.5 shadow-xs cursor-pointer py-2 px-5"
          >
            <Save size={14} />
            {saving ? 'Menyimpan...' : 'Simpan Pengaturan Gateway'}
          </Button>
        </div>
      </form>
    </Card>
  )
}
