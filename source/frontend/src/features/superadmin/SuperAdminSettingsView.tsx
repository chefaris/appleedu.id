import { useState, useRef, type FormEvent, type ChangeEvent } from 'react'
import {
  Building2, CheckCircle2, Image as ImageIcon, KeyRound, Lock,
  Save, ShieldCheck, Trash2, Upload, User, Sparkles
} from 'lucide-react'
import { useAuth } from '@/features/auth/AuthContext'
import { superAdminApi } from './api'
import {
  getAppBrandingSettings, saveAppBrandingSettings, resetAppBrandingSettings,
  type AppBrandingSettings
} from './appBrandingSettings'
import { getInvoiceSettings, saveInvoiceSettings } from './invoiceSettings'

interface SuperAdminSettingsViewProps {
  onSavedNotice?: (msg: string) => void
}

export function SuperAdminSettingsView({ onSavedNotice }: SuperAdminSettingsViewProps) {
  const { user, refreshUser } = useAuth()
  const logoInputRef = useRef<HTMLInputElement>(null)

  // Account form state
  const [name, setName] = useState(user?.name || 'applewifi')
  const [email, setEmail] = useState(user?.email || 'admin@applewifi.co.id')
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [accountSaving, setAccountSaving] = useState(false)
  const [accountError, setAccountError] = useState('')
  const [accountSuccess, setAccountSuccess] = useState('')

  // Branding form state
  const [branding, setBranding] = useState<AppBrandingSettings>(() => getAppBrandingSettings())
  const [brandingSaved, setBrandingSaved] = useState(false)

  function updateBrandingField<K extends keyof AppBrandingSettings>(key: K, value: AppBrandingSettings[K]) {
    setBranding(prev => ({ ...prev, [key]: value }))
    setBrandingSaved(false)
  }

  function handleLogoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    if (file.size > 2 * 1024 * 1024) {
      alert('Ukuran file maksimal adalah 2MB.')
      return
    }

    const reader = new FileReader()
    reader.onload = e => {
      const result = e.target?.result as string
      if (result) {
        updateBrandingField('customLogoUrl', result)
        updateBrandingField('logoType', 'custom')
      }
    }
    reader.readAsDataURL(file)
  }

  async function handleSaveAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setAccountSaving(true)
    setAccountError('')
    setAccountSuccess('')

    if (newPassword && newPassword.length < 8) {
      setAccountError('Password baru minimal 8 karakter.')
      setAccountSaving(false)
      return
    }

    if (newPassword && newPassword !== confirmPassword) {
      setAccountError('Konfirmasi password baru tidak cocok.')
      setAccountSaving(false)
      return
    }

    if (newPassword && !currentPassword) {
      setAccountError('Password saat ini wajib diisi untuk mengganti password.')
      setAccountSaving(false)
      return
    }

    try {
      const response = await superAdminApi.updateProfile({
        name: name.trim(),
        email: email.trim().toLowerCase(),
        current_password: currentPassword || undefined,
        password: newPassword || undefined,
        password_confirmation: confirmPassword || undefined,
      })

      setAccountSuccess(response.message || 'Profil superadmin berhasil diperbarui.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')

      await refreshUser()
      if (onSavedNotice) {
        onSavedNotice('Kredensial dan profil superadmin berhasil diperbarui.')
      }
    } catch (err: any) {
      setAccountError(err.message || 'Gagal memperbarui profil akun superadmin.')
    } finally {
      setAccountSaving(false)
    }
  }

  function handleSaveBranding(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    saveAppBrandingSettings(branding)
    try {
      const inv = getInvoiceSettings()
      if (inv.companyName !== branding.companyName) {
        saveInvoiceSettings({ ...inv, companyName: branding.companyName })
      }
    } catch {
      // ignore
    }
    setBrandingSaved(true)
    if (onSavedNotice) {
      onSavedNotice('Pengaturan identitas perusahaan dan logo aplikasi berhasil disimpan!')
    }
    setTimeout(() => setBrandingSaved(false), 4000)
  }

  function handleResetBranding() {
    if (window.confirm('Kembalikan logo dan nama aplikasi ke bawaan sistem appleEdu?')) {
      const defaults = resetAppBrandingSettings()
      setBranding(defaults)
      setBrandingSaved(true)
      setTimeout(() => setBrandingSaved(false), 3000)
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-600">
            <ShieldCheck size={20} />
          </span>
          <div>
            <h2 className="text-base font-bold text-slate-900">Pengaturan Akun & Aplikasi Superadmin</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Kelola kredensial login (username & password), nama perusahaan, dan kustomisasi logo aplikasi kontrol plane.
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        {/* Card 1: Kredensial Akun Superadmin */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between">
          <form onSubmit={handleSaveAccount} className="space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <User size={18} className="text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">Kredensial & Akun Superadmin</h3>
            </div>

            {accountError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                {accountError}
              </div>
            )}

            {accountSuccess && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                <CheckCircle2 size={15} className="text-emerald-600" />
                {accountSuccess}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Nama Administrator Superadmin
              </label>
              <input
                required
                value={name}
                onChange={e => setName(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                placeholder="Contoh: applewifi / Super Admin"
              />
              <p className="text-[10px] text-slate-400 mt-1">Nama ini muncul pada kartu profil di sidebar bawah.</p>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Email / Username Login
              </label>
              <input
                required
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                placeholder="admin@applewifi.co.id"
              />
              <p className="text-[10px] text-slate-400 mt-1">Digunakan untuk autentikasi login ke sistem pusat.</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3 mt-4">
              <div className="flex items-center gap-2">
                <Lock size={15} className="text-slate-600" />
                <h4 className="text-xs font-bold text-slate-800">Ubah Password Superadmin</h4>
              </div>
              <p className="text-[10px] text-slate-500">
                Kosongkan bagian ini jika Anda tidak bermaksud mengganti password saat ini.
              </p>

              <div>
                <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                  Password Saat Ini
                </label>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={e => setCurrentPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="Masukkan password lama"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                    Password Baru
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    placeholder="Minimal 8 karakter"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                    Konfirmasi Password Baru
                  </label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                    placeholder="Ulangi password baru"
                  />
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={accountSaving}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 active:scale-95 disabled:opacity-50"
              >
                <Save size={14} />
                {accountSaving ? 'Menyimpan Kredensial…' : 'Simpan Perubahan Akun'}
              </button>
            </div>
          </form>
        </div>

        {/* Card 2: Nama Perusahaan & Logo Aplikasi */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-col justify-between">
          <form onSubmit={handleSaveBranding} className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Building2 size={18} className="text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Nama Perusahaan & Logo Aplikasi</h3>
              </div>
              <button
                type="button"
                onClick={handleResetBranding}
                className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
              >
                Reset Default
              </button>
            </div>

            {brandingSaved && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800">
                <CheckCircle2 size={15} className="text-emerald-600" />
                Branding nama perusahaan dan logo aplikasi berhasil disimpan!
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                Nama Perusahaan / Organisasi Pemilik SaaS
              </label>
              <input
                value={branding.companyName}
                onChange={e => updateBrandingField('companyName', e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                placeholder="Contoh: PT. APPLEWIFI SELALU LANCAR"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Nama / Judul Aplikasi
                </label>
                <input
                  value={branding.appName}
                  onChange={e => updateBrandingField('appName', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 font-bold focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="appleEdu"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">
                  Tagline / Subtitle Sidebar
                </label>
                <input
                  value={branding.appSubtitle}
                  onChange={e => updateBrandingField('appSubtitle', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 uppercase focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="CONTROL PLANE"
                />
              </div>
            </div>

            {/* Logo Upload Section */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">Logo Aplikasi / Kontrol Plane</span>
                <span className="text-[10px] text-slate-500">Maksimal 2MB (PNG/JPG/SVG/WebP)</span>
              </div>

              <div className="flex items-center gap-4">
                {branding.logoType === 'custom' && branding.customLogoUrl ? (
                  <div className="relative group">
                    <img
                      src={branding.customLogoUrl}
                      alt="Logo Aplikasi"
                      className="h-12 w-12 object-contain rounded-xl border border-slate-200 bg-white p-1"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        updateBrandingField('customLogoUrl', '')
                        updateBrandingField('logoType', 'default')
                      }}
                      className="absolute -top-1.5 -right-1.5 rounded-full bg-rose-500 p-1 text-white shadow hover:bg-rose-600"
                      title="Gunakan Logo Bawaan"
                    >
                      <Trash2 size={11} />
                    </button>
                  </div>
                ) : (
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white font-black text-sm tracking-tight shadow-sm shadow-blue-200">
                    {branding.badgeText || 'ae'}
                  </div>
                )}

                <div className="space-y-1">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png, image/jpeg, image/svg+xml, image/webp"
                    className="hidden"
                    onChange={handleLogoUpload}
                  />
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                  >
                    <Upload size={13} />
                    Pilih Logo Kustom
                  </button>
                  <p className="text-[10px] text-slate-400">
                    {branding.logoType === 'custom' && branding.customLogoUrl
                      ? 'Logo kustom aktif di header sidebar'
                      : 'Sedang menggunakan logo bawaan kotak'}
                  </p>
                </div>
              </div>

              {branding.logoType === 'default' && (
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 uppercase mb-1">
                    Teks Badge Logo Bawaan (2-3 Karakter)
                  </label>
                  <input
                    value={branding.badgeText}
                    onChange={e => updateBrandingField('badgeText', e.target.value.slice(0, 4))}
                    className="w-24 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-800 font-bold uppercase text-center focus:border-blue-500"
                    placeholder="ae"
                    maxLength={4}
                  />
                </div>
              )}
            </div>

            {/* Live Preview Box */}
            <div className="rounded-xl border border-dashed border-blue-200 bg-blue-50/50 p-4">
              <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600 mb-2">
                Pratinjau Tampilan Header Sidebar
              </p>
              <div className="flex items-center gap-3 bg-white p-3 rounded-xl border border-slate-200/80 shadow-sm">
                {branding.logoType === 'custom' && branding.customLogoUrl ? (
                  <img
                    src={branding.customLogoUrl}
                    alt="Preview"
                    className="h-10 w-10 object-contain rounded-xl"
                  />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white font-black text-sm tracking-tight shadow-sm shadow-blue-200">
                    {branding.badgeText || 'ae'}
                  </div>
                )}
                <div>
                  <p className="text-[17px] font-bold tracking-tight text-slate-950">
                    {branding.appName || 'appleEdu'}
                  </p>
                  <p className="text-[10px] font-bold tracking-wider text-slate-400">
                    {branding.appSubtitle || 'CONTROL PLANE'}
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 active:scale-95"
              >
                <Save size={14} />
                Simpan Branding & Logo
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
