import { useCallback, useEffect, useState } from 'react'
import { Check, Clock3, KeyRound, RefreshCw } from 'lucide-react'
import AppShell from '@/components/layout/AppShell'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button, Card, Input } from '@/components/ui'
import { passwordResetRequestsApi, type PasswordResetRequest } from '@/features/admin/passwordResetRequestsApi'
import { formatDateTime24 } from '@/lib/time'

export default function AdminPasswordResets() {
  const [requests, setRequests] = useState<PasswordResetRequest[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [password, setPassword] = useState('')
  const [passwordConfirmation, setPasswordConfirmation] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const loadRequests = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await passwordResetRequestsApi.list()
      setRequests(response.data)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Permintaan reset belum dapat dimuat.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadRequests()
  }, [loadRequests])

  function selectRequest(id: number) {
    setSelectedId(current => current === id ? null : id)
    setPassword('')
    setPasswordConfirmation('')
    setError('')
    setNotice('')
  }

  async function resetPassword(event: React.FormEvent, requestId: number) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      const response = await passwordResetRequestsApi.reset(requestId, password, passwordConfirmation)
      setNotice(response.message)
      setSelectedId(null)
      setPassword('')
      setPasswordConfirmation('')
      await loadRequests()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Password belum dapat diatur ulang.')
    } finally {
      setSaving(false)
    }
  }

  return <AppShell title="Permintaan Reset Password">
    <PageHeader
      eyebrow="Manajemen akun"
      title="Permintaan reset password"
      description="Tinjau permintaan pengguna, lalu atur password baru secara manual dan sampaikan kepada pengguna melalui jalur yang aman."
      action={<Button variant="secondary" onClick={() => void loadRequests()} disabled={loading}><RefreshCw size={15} />Muat ulang</Button>}
    />
    {notice && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
    {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {loading ? (
      <Card className="p-6 text-sm text-slate-500">Memuat permintaan...</Card>
    ) : requests.length === 0 ? (
      <Card className="p-8 text-center">
        <Check size={24} className="mx-auto text-emerald-600" />
        <h2 className="mt-3 font-semibold text-slate-900">Tidak ada permintaan tertunda</h2>
        <p className="mt-1 text-sm text-slate-500">Permintaan reset password baru akan muncul di halaman ini.</p>
      </Card>
    ) : (
      <div className="space-y-4">
        {requests.map(request => <Card key={request.id} className="p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700"><KeyRound size={19} /></div>
            <div className="min-w-0 flex-1">
              <h2 className="truncate font-semibold text-slate-900">{request.user.name}</h2>
              <p className="mt-1 truncate text-sm text-slate-600">{request.user.email}{request.user.username ? ` · ${request.user.username}` : ''}</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-400"><Clock3 size={13} />Permintaan {formatDateTime24(request.requested_at)}</p>
            </div>
            <Button variant="secondary" onClick={() => selectRequest(request.id)} aria-expanded={selectedId === request.id}>
              <KeyRound size={15} />{selectedId === request.id ? 'Tutup form' : 'Atur password'}
            </Button>
          </div>
          {selectedId === request.id && <form onSubmit={event => void resetPassword(event, request.id)} className="mt-5 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-slate-700">Password baru (minimal 10 karakter)</span>
              <Input type="password" autoComplete="new-password" minLength={10} required value={password} onChange={event => setPassword(event.target.value)} />
            </label>
            <label className="block">
              <span className="mb-2 block text-xs font-semibold text-slate-700">Konfirmasi password</span>
              <Input type="password" autoComplete="new-password" minLength={10} required value={passwordConfirmation} onChange={event => setPasswordConfirmation(event.target.value)} />
            </label>
            <Button type="submit" disabled={saving || password.length < 10 || password !== passwordConfirmation}>
              {saving ? 'Menyimpan...' : 'Reset password'}
            </Button>
          </form>}
        </Card>)}
      </div>
    )}
  </AppShell>
}
