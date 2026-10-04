import { useState } from 'react'
import { ArrowLeft, CheckCircle2, KeyRound } from 'lucide-react'
import { Link } from 'react-router'
import { Brand } from '@/components/shared/Brand'
import { Button, Card, Input } from '@/components/ui'
import { authApi } from '@/features/auth/api'

export default function ForgotPassword() {
  const [identifier, setIdentifier] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      await authApi.requestPasswordReset(identifier.trim())
      setSubmitted(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Permintaan belum dapat dikirim. Silakan coba kembali.')
    } finally {
      setLoading(false)
    }
  }

  return <main className="flex min-h-screen items-center justify-center bg-[#F6F8FB] p-4">
    <Card className="w-full max-w-md p-6 sm:p-8">
      <Brand />
      <p className="mt-8 text-[11px] font-bold uppercase tracking-[.15em] text-blue-700">Bantuan akun</p>
      <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">Minta reset password</h1>
      <p className="mt-2 text-sm leading-6 text-slate-500">Masukkan email atau username. Admin sekolah akan meninjau permintaan dan mengatur password baru secara manual.</p>
      {submitted ? (
        <div role="status" className="mt-6 flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800">
          <CheckCircle2 size={18} className="mt-1 shrink-0" />
          <span>Jika akun ditemukan, permintaan reset password akan ditinjau oleh admin. Silakan hubungi admin sekolah untuk tindak lanjut.</span>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-4">
          <label className="block">
            <span className="mb-2 block text-xs font-semibold text-slate-700">Email atau username</span>
            <div className="relative">
              <KeyRound size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <Input className="pl-10" value={identifier} onChange={event => setIdentifier(event.target.value)} autoComplete="username" required maxLength={255} />
            </div>
          </label>
          {error && <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-xs leading-5 text-red-700">{error}</p>}
          <Button type="submit" size="lg" className="w-full" disabled={loading || !identifier.trim()}>
            {loading ? 'Mengirim permintaan...' : 'Kirim permintaan reset'}
          </Button>
        </form>
      )}
      <Link to="/login" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-950">
        <ArrowLeft size={16} />Kembali ke login
      </Link>
    </Card>
  </main>
}
