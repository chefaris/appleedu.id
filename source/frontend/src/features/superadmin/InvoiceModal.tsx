import { useState, useId } from 'react'
import { Printer, X, SlidersHorizontal, Check } from 'lucide-react'
import type { ManagedTenant } from './api'
import { getInvoiceSettings } from './invoiceSettings'

interface InvoiceModalProps {
  tenant: ManagedTenant
  onClose: () => void
}

function terbilangAngka(n: number): string {
  const bilangan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas']
  if (n < 0) return 'Minus ' + terbilangAngka(Math.abs(n))
  if (n < 12) return bilangan[n]
  if (n < 20) return terbilangAngka(n - 10) + ' Belas'
  if (n < 100) return terbilangAngka(Math.floor(n / 10)) + ' Puluh' + (n % 10 !== 0 ? ' ' + terbilangAngka(n % 10) : '')
  if (n < 200) return 'Seratus' + (n - 100 !== 0 ? ' ' + terbilangAngka(n - 100) : '')
  if (n < 1000) return terbilangAngka(Math.floor(n / 100)) + ' Ratus' + (n % 100 !== 0 ? ' ' + terbilangAngka(n % 100) : '')
  if (n < 2000) return 'Seribu' + (n - 1000 !== 0 ? ' ' + terbilangAngka(n - 1000) : '')
  if (n < 1000000) return terbilangAngka(Math.floor(n / 1000)) + ' Ribu' + (n % 1000 !== 0 ? ' ' + terbilangAngka(n % 1000) : '')
  if (n < 1000000000) return terbilangAngka(Math.floor(n / 1000000)) + ' Juta' + (n % 1000000 !== 0 ? ' ' + terbilangAngka(n % 1000000) : '')
  if (n < 1000000000000) return terbilangAngka(Math.floor(n / 1000000000)) + ' Miliar' + (n % 1000000000 !== 0 ? ' ' + terbilangAngka(n % 1000000000) : '')
  return String(n)
}

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(amount)
}

function formatDateIndo(dateStr: string): string {
  if (!dateStr) return ''
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
  ]
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  return `${String(d.getDate()).padStart(2, '0')} ${months[d.getMonth()]} ${d.getFullYear()}`
}

function formatDateSlash(dateStr: string): string {
  if (!dateStr) return ''
  const d = new Date(dateStr)
  if (isNaN(d.getTime())) return dateStr
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`
}

export function InvoiceModal({ tenant, onClose }: InvoiceModalProps) {
  const currentYear = new Date().getFullYear()
  const todayIso = new Date().toISOString().split('T')[0]

  // Default values from Tenant
  const initialPrice = tenant.plan?.price_yearly || 7333000
  const tenantCode = tenant.school_code || `SCH-${tenant.id}`
  const tenantIdNumber = `24${String(tenant.id).replace(/\D/g, '').padEnd(8, '0').slice(0, 8)}`

  // Saved Invoice Settings from Pengaturan Invoice
  const savedSettings = getInvoiceSettings()

  // Form states
  const [refNumber, setRefNumber] = useState(`${savedSettings.refPrefix || 'INV/APPLEWIFI'}_${currentYear}/001706`)
  const [invoiceDate, setInvoiceDate] = useState(todayIso)
  const [tenantClientId, setTenantClientId] = useState(tenantIdNumber || '2400001801')

  // Company Information
  const [companyName, setCompanyName] = useState(savedSettings.companyName)
  const [companyAddress1, setCompanyAddress1] = useState(savedSettings.addressLine1)
  const [companyAddress2, setCompanyAddress2] = useState(savedSettings.addressLine2)
  const [companyCity, setCompanyCity] = useState(savedSettings.city)
  const [companyPhone, setCompanyPhone] = useState(savedSettings.phone)
  const [companyEmail, setCompanyEmail] = useState(savedSettings.email)

  // Client Information
  const [clientName, setClientName] = useState(tenant.name.toUpperCase())
  const [clientAddress1, setClientAddress1] = useState(`Jl. Pendidikan No. 1, ${tenant.school_code || 'Kampus Utama'}`)
  const [clientAddress2, setClientAddress2] = useState('Kec. Pusat, Kabupaten / Kota')
  const [clientCity, setClientCity] = useState('Jawa Tengah 51212')
  const [clientPhone, setClientPhone] = useState(tenant.initial_admin?.email ? `Email. ${tenant.initial_admin.email}` : 'Telp. (0285) 391980')

  // Invoice Items
  const [itemTitle, setItemTitle] = useState(`Layanan appleEdu SaaS - ${tenant.plan?.name || 'Pro Plan'}`)
  const [itemSubtitle1, setItemSubtitle1] = useState('Dedicated Cloud Hosting & Learning Management System')
  const [itemSubtitle2, setItemSubtitle2] = useState('Support CBT Terintegrasi & Akun Guru Siswa')
  const [grossPrice, setGrossPrice] = useState(initialPrice)
  const [taxType, setTaxType] = useState<'inclusive' | 'exclusive' | 'none'>('inclusive')
  const [includePph23, setIncludePph23] = useState(true)

  // Bank Info
  const [bankName, setBankName] = useState(savedSettings.bankName)
  const [bankCode, setBankCode] = useState(savedSettings.bankCode)
  const [bankAccount, setBankAccount] = useState(savedSettings.accountNumber)
  const [bankAccountName, setBankAccountName] = useState(savedSettings.accountHolder)
  const [paymentMethodText, setPaymentMethodText] = useState(savedSettings.paymentMethodText)

  // Signatory & Stamp
  const [signatoryName, setSignatoryName] = useState(savedSettings.signatoryName)
  const [stampTextTop, setStampTextTop] = useState(savedSettings.stampTextTop)
  const [stampTextBottom, setStampTextBottom] = useState(savedSettings.stampTextBottom)
  const [logoType, setLogoType] = useState(savedSettings.logoType)
  const [customLogoUrl, setCustomLogoUrl] = useState(savedSettings.customLogoUrl)
  const [signatureImage, setSignatureImage] = useState(savedSettings.signatureImage)
  const [customStampImage, setCustomStampImage] = useState(savedSettings.customStampImage)
  const [notesText, setNotesText] = useState(savedSettings.notes)

  // Customization drawer toggle
  const [showConfig, setShowConfig] = useState(false)

  // Calculations
  const dpp = taxType === 'inclusive' ? Math.round(grossPrice / 1.11) : grossPrice
  const ppn = taxType === 'inclusive' ? grossPrice - dpp : (taxType === 'exclusive' ? Math.round(grossPrice * 0.11) : 0)
  const pph23 = includePph23 ? Math.round(dpp * 0.02) : 0
  const netTotal = taxType === 'inclusive' ? grossPrice - ppn - pph23 : grossPrice + ppn - pph23
  const terbilangText = terbilangAngka(netTotal) + ' Rupiah'

  function handlePrint() {
    window.print()
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-2 sm:p-4 backdrop-blur-sm overflow-y-auto"
      role="presentation"
      onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="invoice-title"
        className="relative my-auto flex flex-col w-full max-w-4xl max-h-[96vh] rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
      >
        {/* Top Control Header (Hidden when printed) */}
        <div className="print:hidden flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <h2 id="invoice-title" className="text-sm font-bold text-slate-800">Preview Kuitansi & Invoice</h2>
            <span className="rounded-md bg-blue-100 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
              {tenant.name}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowConfig(!showConfig)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100"
            >
              <SlidersHorizontal size={13} />
              {showConfig ? 'Sembunyikan Pengaturan' : 'Sesuaikan Data'}
            </button>
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 active:scale-95"
            >
              <Printer size={14} />
              Cetak / Simpan PDF
            </button>
            <button
              onClick={onClose}
              className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 transition"
              aria-label="Tutup"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Configuration Drawer (Hidden when printed) */}
        {showConfig && (
          <div className="print:hidden border-b border-slate-200 bg-slate-50/80 p-4 text-xs space-y-3 max-h-56 overflow-y-auto">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">No. Referensi</label>
                <input
                  value={refNumber}
                  onChange={e => setRefNumber(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Tanggal</label>
                <input
                  type="date"
                  value={invoiceDate}
                  onChange={e => setInvoiceDate(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">ID Tenant / Klien</label>
                <input
                  value={tenantClientId}
                  onChange={e => setTenantClientId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Penerima (Nama Sekolah / Dinas)</label>
                <input
                  value={clientName}
                  onChange={e => setClientName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Alamat Penerima</label>
                <input
                  value={clientAddress1}
                  onChange={e => setClientAddress1(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Harga Total Tagihan (Rp)</label>
                <input
                  type="number"
                  value={grossPrice}
                  onChange={e => setGrossPrice(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Judul Layanan</label>
                <input
                  value={itemTitle}
                  onChange={e => setItemTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Keterangan Layanan</label>
                <input
                  value={itemSubtitle1}
                  onChange={e => setItemSubtitle1(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Penandatangan</label>
                <input
                  value={signatoryName}
                  onChange={e => setSignatoryName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
          </div>
        )}

        {/* Printable Sheet Viewport */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 bg-slate-100 print:p-0 print:bg-white print:overflow-visible">
          {/* A4 Sheet Container */}
          <div
            id="printable-kuitansi"
            className="mx-auto w-full max-w-[760px] bg-white p-8 sm:p-12 shadow-md print:shadow-none print:p-8 text-slate-900 border border-slate-200 print:border-0 rounded-lg print:rounded-none"
            style={{ fontFamily: 'Arial, Helvetica, sans-serif' }}
          >
            {/* Header: Logo and Reference */}
            <div className="flex items-start justify-between pb-6">
              {/* Left Brand Logo */}
              <div className="flex items-center gap-2">
                {logoType === 'custom' && customLogoUrl ? (
                  <img
                    src={customLogoUrl}
                    alt="Logo"
                    className="h-16 max-w-[220px] object-contain"
                  />
                ) : (
                  <>
                    <svg width="42" height="42" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg">
                      {/* Apple Body */}
                      <path
                        d="M50 88C36 88 24 76 24 59C24 45 34 38 43 38C47 38 50 40 50 40C50 40 53 38 57 38C66 38 76 45 76 59C76 76 64 88 50 88Z"
                        fill="#E11D48"
                      />
                      {/* Leaf */}
                      <path
                        d="M50 36C50 26 56 20 62 18C62 26 56 34 50 36Z"
                        fill="#16A34A"
                      />
                      {/* Wifi Arcs */}
                      <path
                        d="M28 26C35 19 44 15 54 15"
                        stroke="#16A34A"
                        strokeWidth="5"
                        strokeLinecap="round"
                      />
                      <path
                        d="M36 32C41 27 47 24 54 24"
                        stroke="#16A34A"
                        strokeWidth="4"
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="text-2xl font-black tracking-tight" style={{ color: '#E11D48' }}>
                      apple<span style={{ color: '#16A34A' }}>wifi</span>
                    </div>
                  </>
                )}
              </div>

              {/* Right Reference Box */}
              <div className="text-right">
                <h1 className="text-xl font-bold tracking-wider" style={{ color: '#1E3A8A' }}>
                  INVOICE
                </h1>
                <div className="mt-2 text-[11px] leading-tight space-y-0.5">
                  <div className="grid grid-cols-[130px_1fr] text-left">
                    <span className="font-semibold text-slate-800">Referensi</span>
                    <span className="font-bold text-slate-900">: {refNumber}</span>
                  </div>
                  <div className="grid grid-cols-[130px_1fr] text-left">
                    <span className="font-semibold text-slate-800">Tanggal Pembayaran</span>
                    <span className="font-bold text-slate-900">: {formatDateSlash(invoiceDate)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Two Column: Nama Perusahaan vs Telah Terima dari */}
            <div className="grid grid-cols-2 gap-8 pt-4 pb-6">
              {/* Left Column */}
              <div>
                <div className="border-b-2 border-slate-900 pb-1 mb-2">
                  <h3 className="text-xs font-bold text-slate-900">Nama Perusahaan</h3>
                </div>
                <div className="text-[11px] leading-relaxed text-slate-800">
                  <p className="font-bold">{companyName}</p>
                  <p>{companyAddress1}</p>
                  <p>{companyAddress2}</p>
                  <p>{companyCity}</p>
                  <p>{companyPhone}</p>
                  <p className="text-blue-600 underline">{companyEmail}</p>
                </div>
              </div>

              {/* Right Column */}
              <div>
                <div className="border-b-2 border-slate-900 pb-1 mb-2">
                  <h3 className="text-xs font-bold text-slate-900">Telah Terima dari</h3>
                </div>
                <div className="text-[11px] leading-relaxed text-slate-800">
                  <p className="font-bold">{clientName}</p>
                  <p>{clientAddress1}</p>
                  <p>{clientAddress2}</p>
                  <p>{clientCity}</p>
                  <p>{clientPhone}</p>
                </div>
              </div>
            </div>

            {/* Tenant ID Badge */}
            <div className="text-right text-[11px] font-bold text-slate-700 mb-1">
              ID {tenantClientId}
            </div>

            {/* Main Item Table */}
            <table className="w-full border-collapse text-[11px]">
              <thead>
                <tr className="bg-[#334155] text-white">
                  <th className="py-2.5 px-3 text-left font-bold w-[45%]">Pembayaran</th>
                  <th className="py-2.5 px-3 text-center font-bold w-[18%]">Harga</th>
                  <th className="py-2.5 px-3 text-center font-bold w-[15%]">Pajak</th>
                  <th className="py-2.5 px-3 text-right font-bold w-[22%]">Jumlah</th>
                </tr>
              </thead>
              <tbody>
                <tr className="border-b border-slate-200">
                  {/* Pembayaran description */}
                  <td className="py-3 px-3 align-top bg-slate-50/50">
                    <p className="font-bold text-slate-900">{itemTitle}</p>
                    <p className="text-slate-600 mt-1">{itemSubtitle1}</p>
                    <p className="text-slate-600">{itemSubtitle2}</p>
                  </td>

                  {/* Harga */}
                  <td className="py-3 px-3 text-center align-top font-bold text-slate-900">
                    Rp{formatRupiah(grossPrice)}
                  </td>

                  {/* Pajak */}
                  <td className="py-3 px-3 text-center align-top text-slate-700 capitalize">
                    {taxType}
                  </td>

                  {/* Jumlah */}
                  <td className="py-3 px-3 text-right align-top font-bold text-slate-900 whitespace-nowrap">
                    Rp {formatRupiah(grossPrice)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* Subtotal & Tax Calculation */}
            <div className="flex justify-end pt-3 pb-3 text-[11px]">
              <div className="w-[280px] space-y-1 text-right">
                {ppn > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-700">PPN 11% (-)</span>
                    <span className="font-semibold text-slate-900 whitespace-nowrap">Rp {formatRupiah(ppn)}</span>
                  </div>
                )}
                {pph23 > 0 && (
                  <div className="flex justify-between">
                    <span className="text-slate-700">PPH 23 (-)</span>
                    <span className="font-semibold text-slate-900 whitespace-nowrap">Rp {formatRupiah(pph23)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-1 border-t border-slate-300 font-bold text-xs text-slate-950">
                  <span>Uang Sejumlah</span>
                  <span className="whitespace-nowrap">Rp {formatRupiah(netTotal)}</span>
                </div>
              </div>
            </div>

            {/* Terbilang Bar */}
            <div className="my-3 rounded bg-[#334155] px-4 py-2 text-white text-[11px] font-serif italic">
              <span className="font-bold font-sans not-italic">Terbilang : </span>
              {terbilangText}
            </div>

            {/* Catatan */}
            <div className="pt-2 pb-5 text-[10px] leading-relaxed text-slate-700">
              <p className="font-bold text-slate-900 text-[11px] mb-1">Catatan</p>
              {notesText.split('\n').filter(Boolean).map((line, idx) => (
                <p key={idx}>{line}</p>
              ))}
            </div>

            {/* Bottom Section: Payment Info & Signature */}
            <div className="grid grid-cols-[1.3fr_1fr] items-end gap-3 pt-3">
              {/* Payment Info */}
              <div className="text-[10.5px] leading-relaxed text-slate-800">
                <p className="font-bold text-slate-900 mb-1">Pembayaran</p>
                <p className="italic">{paymentMethodText} {bankName}</p>
                <p className="font-bold text-slate-900 mt-0.5">{bankCode}</p>
                <p>No. Rekening : <span className="font-semibold">{bankAccount}</span></p>
                <p>Atas nama : <span className="font-semibold">{bankAccountName}</span></p>
              </div>

              {/* Signature Box */}
              <div className="text-right text-[11px]">
                <p className="text-slate-800 mb-2">{formatDateIndo(invoiceDate)}</p>

                {/* Stamp & Signature Image */}
                <div className="inline-block relative py-1 my-1">
                  {/* Stamp Graphic */}
                  {customStampImage ? (
                    <img
                      src={customStampImage}
                      alt="Stempel"
                      className="h-12 max-w-[130px] object-contain rotate-[-4deg]"
                    />
                  ) : (
                    <div className="rounded-xl border-2 border-rose-500 px-3 py-1.5 text-center rotate-[-4deg] opacity-90 shadow-sm bg-rose-50/20">
                      <p className="text-[10px] font-black uppercase text-rose-600 tracking-wider">
                        {stampTextTop || 'PT. APPLEWIFI'}
                      </p>
                      <p className="text-[8px] font-bold text-emerald-600 uppercase">
                        {stampTextBottom || 'LUNAS / PAID'}
                      </p>
                      <p className="text-[7px] text-rose-500 mt-0.5 font-mono">{formatDateSlash(invoiceDate)}</p>
                    </div>
                  )}

                  {/* Signature Image */}
                  {signatureImage && (
                    <div className="flex justify-end my-1">
                      <img src={signatureImage} alt="Tanda Tangan" className="h-10 object-contain" />
                    </div>
                  )}
                </div>

                <p className="font-bold text-slate-900 border-t border-slate-300 pt-1 mt-1 inline-block min-w-[170px] text-center">
                  {signatoryName}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
