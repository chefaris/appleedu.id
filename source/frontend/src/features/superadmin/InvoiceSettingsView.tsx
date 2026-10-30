import { useState, useRef, type ChangeEvent } from 'react'
import {
  Building2, Check, CreditCard, FileSignature, Image as ImageIcon,
  RotateCcw, Save, Stamp, Trash2, Upload, Sparkles, CheckCircle2,
} from 'lucide-react'
import {
  getInvoiceSettings, saveInvoiceSettings, resetInvoiceSettings,
  type InvoiceSettings,
} from './invoiceSettings'
import { stripLogoBackground } from './imageBackground'

interface InvoiceSettingsViewProps {
  onSavedNotice?: (msg: string) => void
}

export function InvoiceSettingsView({ onSavedNotice }: InvoiceSettingsViewProps) {
  const [settings, setSettings] = useState<InvoiceSettings>(() => getInvoiceSettings())
  const [savedSuccess, setSavedSuccess] = useState(false)
  const [isProcessingLogo, setIsProcessingLogo] = useState(false)
  const logoInputRef = useRef<HTMLInputElement>(null)
  const signatureInputRef = useRef<HTMLInputElement>(null)
  const stampInputRef = useRef<HTMLInputElement>(null)

  function updateField<K extends keyof InvoiceSettings>(key: K, value: InvoiceSettings[K]) {
    setSettings(prev => ({ ...prev, [key]: value }))
    setSavedSuccess(false)
  }

  function handleFileUpload(
    event: ChangeEvent<HTMLInputElement>,
    callback: (base64: string) => void,
  ) {
    const file = event.target.files?.[0]
    if (!file) return

    // Max 2MB for browser localStorage
    if (file.size > 2 * 1024 * 1024) {
      alert('Ukuran gambar maksimal adalah 2MB.')
      return
    }

    const reader = new FileReader()
    reader.onload = e => {
      const result = e.target?.result as string
      if (result) callback(result)
    }
    reader.readAsDataURL(file)
  }

  async function handleLogoUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    if (!file) return

    // Max 2MB for browser localStorage
    if (file.size > 2 * 1024 * 1024) {
      alert('Ukuran gambar maksimal adalah 2MB.')
      return
    }

    setIsProcessingLogo(true)
    try {
      const transparentLogo = await stripLogoBackground(file)
      updateField('customLogoUrl', transparentLogo)
    } finally {
      setIsProcessingLogo(false)
      event.target.value = ''
    }
  }

  function handleSave() {
    saveInvoiceSettings(settings)
    setSavedSuccess(true)
    if (onSavedNotice) {
      onSavedNotice('Pengaturan template invoice, logo, rekening, dan tanda tangan berhasil disimpan!')
    }
    setTimeout(() => setSavedSuccess(false), 4000)
  }

  function handleReset() {
    if (window.confirm('Apakah Anda yakin ingin mengembalikan seluruh pengaturan invoice ke bawaan awal?')) {
      const defaults = resetInvoiceSettings()
      setSettings(defaults)
      setSavedSuccess(true)
      if (onSavedNotice) {
        onSavedNotice('Pengaturan invoice telah dikembalikan ke bawaan sistem.')
      }
      setTimeout(() => setSavedSuccess(false), 4000)
    }
  }

  return (
    <div className="space-y-6">
      {/* Top Banner / Actions */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-blue-600">
              <FileSignature size={18} />
            </span>
            <h2 className="text-base font-bold text-slate-900">Pengaturan Template Invoice & Kuitansi</h2>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            Kustomisasi logo perusahaan, rekening pembayaran, penandatangan resmi (sign owner), dan stempel kuitansi.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 hover:text-slate-900"
          >
            <RotateCcw size={14} />
            Reset Bawaan
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 active:scale-95"
          >
            {savedSuccess ? <Check size={14} className="text-emerald-300" /> : <Save size={14} />}
            {savedSuccess ? 'Tersimpan!' : 'Simpan Pengaturan'}
          </button>
        </div>
      </div>

      {savedSuccess && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-800">
          <CheckCircle2 size={16} className="text-emerald-600" />
          Pengaturan berhasil disimpan. Perubahan otomatis diterapkan ke seluruh pembuatan invoice dan kuitansi!
        </div>
      )}

      {/* Grid: Forms (Left) and Live Preview (Right) */}
      <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
        {/* Form Container */}
        <div className="space-y-6">
          {/* 1. LOGO PERUSAHAAN */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <ImageIcon size={17} className="text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">Logo Perusahaan / Penerbit</h3>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap gap-4 text-xs font-medium text-slate-700">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="logoType"
                    checked={settings.logoType === 'default'}
                    onChange={() => updateField('logoType', 'default')}
                    className="accent-blue-600"
                  />
                  Logo Bawaan (AppleWifi)
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="logoType"
                    checked={settings.logoType === 'custom'}
                    onChange={() => updateField('logoType', 'custom')}
                    className="accent-blue-600"
                  />
                  Upload Logo Kustom
                </label>
              </div>

              {settings.logoType === 'custom' && (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/70 p-4 space-y-3">
                  <div className="flex items-center gap-4">
                    {settings.customLogoUrl ? (
                      <div className="relative group">
                        <img
                          src={settings.customLogoUrl}
                          alt="Logo Preview"
                          className="h-14 max-w-[180px] object-contain rounded border border-slate-200 bg-white p-1"
                        />
                        <button
                          type="button"
                          onClick={() => updateField('customLogoUrl', '')}
                          className="absolute -top-2 -right-2 rounded-full bg-rose-500 p-1 text-white shadow hover:bg-rose-600"
                          title="Hapus Logo"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    ) : (
                      <div className="grid h-14 w-28 place-items-center rounded-lg border border-slate-200 bg-white text-slate-400 text-[11px]">
                        Belum ada logo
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
                        disabled={isProcessingLogo}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <Upload size={13} />
                        {isProcessingLogo ? 'Menghapus background...' : 'Pilih Gambar Logo'}
                      </button>
                      <p className="text-[10px] text-slate-500">Mendukung format PNG, JPG, SVG, WebP (Maks 2MB). Background logo otomatis dihapus (transparan).</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 2. IDENTITAS PERUSAHAAN */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Building2 size={17} className="text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">Identitas Perusahaan (Penerbit Invoice)</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Nama Perusahaan / Legal</label>
                <input
                  value={settings.companyName}
                  onChange={e => updateField('companyName', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="Contoh: PT. APPLEWIFI SELALU LANCAR"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Alamat Baris 1</label>
                <input
                  value={settings.addressLine1}
                  onChange={e => updateField('addressLine1', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="Pandanaran Hill, Cluster Garden"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Alamat Baris 2</label>
                <input
                  value={settings.addressLine2}
                  onChange={e => updateField('addressLine2', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="Jl. Pandan Merah Blok D No. 20"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Kota & Provinsi</label>
                <input
                  value={settings.city}
                  onChange={e => updateField('city', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="Semarang, Jawa Tengah"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Nomor Telepon / WhatsApp</label>
                <input
                  value={settings.phone}
                  onChange={e => updateField('phone', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="Telp. 0811262112"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Email Resmi Tagihan</label>
                <input
                  value={settings.email}
                  onChange={e => updateField('email', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="admin@applewifi.co.id"
                />
              </div>
            </div>
          </div>

          {/* 3. DATA REKENING & PEMBAYARAN */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <CreditCard size={17} className="text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">Data Rekening Bank Penerima</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Nama Bank</label>
                <input
                  value={settings.bankName}
                  onChange={e => updateField('bankName', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="Contoh: Bank Syariah Indonesia"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Singkatan / Kode Bank</label>
                <input
                  value={settings.bankCode}
                  onChange={e => updateField('bankCode', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="Contoh: BSI / MANDIRI / BCA"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Nomor Rekening</label>
                <input
                  value={settings.accountNumber}
                  onChange={e => updateField('accountNumber', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 font-mono font-semibold focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="Contoh: 725-289-6257"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Atas Nama Rekening</label>
                <input
                  value={settings.accountHolder}
                  onChange={e => updateField('accountHolder', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="PT. Applewifi Selalu Lancar"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Keterangan Metode Transfer</label>
                <input
                  value={settings.paymentMethodText}
                  onChange={e => updateField('paymentMethodText', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="Melalui Transfer ke Rekening"
                />
              </div>
            </div>
          </div>

          {/* 4. TANDA TANGAN & STEMPEL (SIGN OWNER) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Stamp size={17} className="text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">Penandatangan & Stempel (Sign Owner)</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Nama Penandatangan (Sign Owner)</label>
                <input
                  value={settings.signatoryName}
                  onChange={e => updateField('signatoryName', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 font-semibold focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="Contoh: Adrian Herry Suhartono"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Jabatan / Role</label>
                <input
                  value={settings.signatoryRole}
                  onChange={e => updateField('signatoryRole', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="Contoh: Direktur Utama / Finance"
                />
              </div>

              {/* Upload Signature Image (Transparent PNG) */}
              <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2">
                <label className="block text-[11px] font-bold text-slate-700 uppercase">
                  Gambar Tanda Tangan Digital (Opsional)
                </label>
                <div className="flex items-center gap-4">
                  {settings.signatureImage ? (
                    <div className="relative group">
                      <img
                        src={settings.signatureImage}
                        alt="Signature Preview"
                        className="h-12 max-w-[150px] object-contain rounded border border-slate-200 bg-white p-1"
                      />
                      <button
                        type="button"
                        onClick={() => updateField('signatureImage', '')}
                        className="absolute -top-2 -right-2 rounded-full bg-rose-500 p-1 text-white shadow hover:bg-rose-600"
                        title="Hapus Tanda Tangan"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ) : (
                    <div className="h-12 w-28 grid place-items-center rounded border border-slate-200 bg-white text-[10px] text-slate-400">
                      Teks Nama Saja
                    </div>
                  )}

                  <div>
                    <input
                      ref={signatureInputRef}
                      type="file"
                      accept="image/png, image/webp"
                      className="hidden"
                      onChange={e => handleFileUpload(e, base64 => updateField('signatureImage', base64))}
                    />
                    <button
                      type="button"
                      onClick={() => signatureInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                    >
                      <Upload size={13} />
                      Upload PNG Tanda Tangan
                    </button>
                    <p className="mt-0.5 text-[10px] text-slate-500">Disarankan format PNG transparan</p>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Teks Stempel Baris Atas</label>
                <input
                  value={settings.stampTextTop}
                  onChange={e => updateField('stampTextTop', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 uppercase focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="PT. APPLEWIFI"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Teks Stempel Baris Bawah</label>
                <input
                  value={settings.stampTextBottom}
                  onChange={e => updateField('stampTextBottom', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-xs text-slate-800 uppercase focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="LUNAS / PAID"
                />
              </div>

              {/* Upload Stamp Image (Optional) */}
              <div className="sm:col-span-2 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 space-y-2">
                <label className="block text-[11px] font-bold text-slate-700 uppercase">
                  Gambar Stempel Kustom (Opsional)
                </label>
                <div className="flex items-center gap-4">
                  {settings.customStampImage ? (
                    <div className="relative group">
                      <img
                        src={settings.customStampImage}
                        alt="Stamp Preview"
                        className="h-12 max-w-[140px] object-contain rounded border border-slate-200 bg-white p-1"
                      />
                      <button
                        type="button"
                        onClick={() => updateField('customStampImage', '')}
                        className="absolute -top-2 -right-2 rounded-full bg-rose-500 p-1 text-white shadow hover:bg-rose-600"
                        title="Hapus Stempel Gambar"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ) : (
                    <div className="h-12 w-28 grid place-items-center rounded border border-slate-200 bg-white text-[10px] text-slate-400">
                      Stempel CSS Standar
                    </div>
                  )}

                  <div>
                    <input
                      ref={stampInputRef}
                      type="file"
                      accept="image/png, image/webp"
                      className="hidden"
                      onChange={e => handleFileUpload(e, base64 => updateField('customStampImage', base64))}
                    />
                    <button
                      type="button"
                      onClick={() => stampInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
                    >
                      <Upload size={13} />
                      Upload Stempel PNG
                    </button>
                    <p className="mt-0.5 text-[10px] text-slate-500">Jika kosong, sistem menggunakan stempel teks otomatis</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 5. CATATAN KUITANSI & PREFIX */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <Sparkles size={17} className="text-blue-600" />
              <h3 className="text-sm font-bold text-slate-900">Catatan Bukti Pembayaran & Format No. Ref</h3>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Prefix Nomor Referensi Invoice</label>
                <input
                  value={settings.refPrefix}
                  onChange={e => updateField('refPrefix', e.target.value)}
                  className="w-full sm:w-1/2 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-mono text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                  placeholder="INV/APPLEWIFI"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Teks Catatan Kuitansi</label>
                <textarea
                  rows={4}
                  value={settings.notes}
                  onChange={e => updateField('notes', e.target.value)}
                  className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800 focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
                />
                <p className="text-[10px] text-slate-400 mt-1">Setiap baris akan ditampilkan sebagai butir catatan pada kuitansi.</p>
              </div>
            </div>
          </div>
        </div>

        {/* Live Preview Container (Sticky) */}
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Live Preview Kuitansi
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              Real-time
            </span>
          </div>

          <div
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-4 text-slate-900 overflow-hidden text-[11px]"
            style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
          >
            {/* Header: Logo and Ref */}
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              {/* Logo */}
              <div className="flex items-center gap-2">
                {settings.logoType === 'custom' && settings.customLogoUrl ? (
                  <img
                    src={settings.customLogoUrl}
                    alt="Logo"
                    className="h-14 max-w-[170px] object-contain"
                  />
                ) : (
                  <div className="flex items-center gap-1.5">
                    <svg width="32" height="32" viewBox="0 0 100 100" fill="none">
                      <path d="M50 88C36 88 24 76 24 59C24 45 34 38 43 38C47 38 50 40 50 40C50 40 53 38 57 38C66 38 76 45 76 59C76 76 64 88 50 88Z" fill="#E11D48" />
                      <path d="M50 36C50 26 56 20 62 18C62 26 56 34 50 36Z" fill="#16A34A" />
                      <path d="M28 26C35 19 44 15 54 15" stroke="#16A34A" strokeWidth="5" strokeLinecap="round" />
                      <path d="M36 32C41 27 47 24 54 24" stroke="#16A34A" strokeWidth="4" strokeLinecap="round" />
                    </svg>
                    <div className="text-lg font-black tracking-tight" style={{ color: '#E11D48' }}>
                      apple<span style={{ color: '#16A34A' }}>wifi</span>
                    </div>
                  </div>
                )}
              </div>

              {/* Header Text */}
              <div className="text-right">
                <span className="text-sm font-bold tracking-wider text-blue-900">INVOICE</span>
                <p className="text-[10px] text-slate-500 font-mono mt-0.5">{settings.refPrefix}_2026/001706</p>
              </div>
            </div>

            {/* Company & Client Mini */}
            <div className="grid grid-cols-2 gap-3 text-[10px] leading-relaxed">
              <div className="border-r border-slate-100 pr-2">
                <p className="font-bold text-slate-900">{settings.companyName || 'Nama Perusahaan'}</p>
                <p className="text-slate-600">{settings.addressLine1}</p>
                <p className="text-slate-600">{settings.city}</p>
                <p className="text-slate-600">{settings.phone}</p>
                <p className="text-blue-600 truncate">{settings.email}</p>
              </div>
              <div className="pl-1">
                <p className="font-bold text-slate-900">SMA NEGERI 2 SEMARANG</p>
                <p className="text-slate-600">Jl. Pendidikan No. 1, Semarang</p>
                <p className="text-slate-600">Jawa Tengah 51212</p>
              </div>
            </div>

            {/* Mini Table Example */}
            <div className="rounded border border-slate-200 overflow-hidden text-[10px]">
              <div className="bg-slate-700 text-white font-bold px-2 py-1 flex justify-between">
                <span>Pembayaran</span>
                <span>Jumlah</span>
              </div>
              <div className="p-2 bg-slate-50/50 flex justify-between items-center">
                <div>
                  <p className="font-bold text-slate-800">Layanan appleEdu SaaS - Starter</p>
                  <p className="text-[9px] text-slate-500">Dedicated Cloud Hosting & LMS</p>
                </div>
                <span className="font-bold text-slate-900">Rp 4.600.000</span>
              </div>
            </div>

            {/* Payment & Sign Owner Bottom */}
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[10px] items-end">
              {/* Bank Transfer Info */}
              <div className="space-y-0.5">
                <p className="font-bold text-slate-900">Pembayaran:</p>
                <p className="italic text-slate-600">{settings.paymentMethodText} {settings.bankName}</p>
                <p className="font-bold text-blue-900">{settings.bankCode}</p>
                <p className="text-slate-800">No. Rek: <span className="font-mono font-semibold">{settings.accountNumber}</span></p>
                <p className="text-slate-600 truncate">a.n {settings.accountHolder}</p>
              </div>

              {/* Sign Owner Box */}
              <div className="text-right space-y-1">
                {/* Stamp */}
                <div className="inline-block">
                  {settings.customStampImage ? (
                    <img
                      src={settings.customStampImage}
                      alt="Stempel"
                      className="h-10 max-w-[100px] object-contain rotate-[-4deg]"
                    />
                  ) : (
                    <div className="inline-block rounded border-2 border-rose-500 px-2 py-1 text-center rotate-[-4deg] bg-rose-50/30">
                      <p className="text-[8px] font-black uppercase text-rose-600 leading-tight">
                        {settings.stampTextTop || 'PT. APPLEWIFI'}
                      </p>
                      <p className="text-[7px] font-bold text-emerald-600 uppercase leading-tight">
                        {settings.stampTextBottom || 'LUNAS / PAID'}
                      </p>
                    </div>
                  )}
                </div>

                {/* Signature Image or Text */}
                {settings.signatureImage ? (
                  <div className="flex justify-end my-0.5">
                    <img
                      src={settings.signatureImage}
                      alt="Tanda Tangan"
                      className="h-9 object-contain"
                    />
                  </div>
                ) : null}

                <p className="font-bold text-slate-900 border-t border-slate-300 pt-0.5 mt-1 inline-block min-w-[120px] text-center">
                  {settings.signatoryName || 'Penandatangan'}
                </p>
                {settings.signatoryRole && (
                  <p className="text-[9px] text-slate-500">{settings.signatoryRole}</p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
