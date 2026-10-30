export interface InvoiceSettings {
  // Logo
  logoType: 'default' | 'custom'
  customLogoUrl: string // Base64 data URI or image URL
  logoWidth: number

  // Company Information
  companyName: string
  addressLine1: string
  addressLine2: string
  city: string
  phone: string
  email: string

  // Bank & Payment Information
  bankName: string
  bankCode: string
  accountNumber: string
  accountHolder: string
  paymentMethodText: string

  // Sign Owner & Stamp
  signatoryName: string
  signatoryRole: string
  signatureImage: string // Base64 data URI or image URL
  stampTextTop: string
  stampTextBottom: string
  customStampImage: string

  // Notes & References
  notes: string
  refPrefix: string
}

export const defaultInvoiceSettings: InvoiceSettings = {
  logoType: 'default',
  customLogoUrl: '',
  logoWidth: 42,
  companyName: 'PT. APPLEWIFI SELALU LANCAR',
  addressLine1: 'Pandanaran Hill, Cluster Garden',
  addressLine2: 'Jl. Pandan Merah Blok D No. 20',
  city: 'Semarang, Jawa Tengah',
  phone: 'Telp. 0811262112',
  email: 'admin@applewifi.co.id',
  bankName: 'Bank Syariah Indonesia',
  bankCode: 'BSI',
  accountNumber: '725-289-6257',
  accountHolder: 'PT. Applewifi Selalu Lancar',
  paymentMethodText: 'Melalui Transfer ke Rekening',
  signatoryName: 'Adrian Herry Suhartono',
  signatoryRole: 'Finance & Operations',
  signatureImage: '',
  stampTextTop: 'PT. APPLEWIFI',
  stampTextBottom: 'LUNAS / PAID',
  customStampImage: '',
  notes: `- Kami sampaikan terima kasih atas pembayaran tagihan yang anda lakukan
- Layanan appleEdu dapat digunakan sampai tagihan berikutnya
- Tanda terima ini adalah sah dan harap disimpan sebagai bukti pembayaran`,
  refPrefix: 'INV/APPLEWIFI',
}

const STORAGE_KEY = 'appleedu_superadmin_invoice_settings'

export function getInvoiceSettings(): InvoiceSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return defaultInvoiceSettings
    const parsed = JSON.parse(raw) as Partial<InvoiceSettings>
    return {
      ...defaultInvoiceSettings,
      ...parsed,
    }
  } catch {
    return defaultInvoiceSettings
  }
}

export function saveInvoiceSettings(settings: InvoiceSettings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch (err) {
    console.error('Gagal menyimpan pengaturan invoice:', err)
  }
}

export function resetInvoiceSettings(): InvoiceSettings {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    // ignore
  }
  return defaultInvoiceSettings
}
