/**
 * Utilitas format waktu dan tanggal 24 jam (tanpa format 12 jam / AM-PM)
 * untuk seluruh aplikasi AppleEdu.
 */

/**
 * Format jam menit 24 jam: "HH:mm" (contoh: "14:30")
 */
export function formatTime24(value?: Date | string | number | null): string {
  if (!value) return '-'
  const date = value instanceof Date ? value : new Date(value)
  if (isNaN(date.getTime())) return '-'

  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

/**
 * Format jam menit detik 24 jam: "HH:mm:ss" (contoh: "14:30:45")
 */
export function formatTimeWithSeconds24(value?: Date | string | number | null): string {
  if (!value) return '-'
  const date = value instanceof Date ? value : new Date(value)
  if (isNaN(date.getTime())) return '-'

  return new Intl.DateTimeFormat('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date)
}

/**
 * Format tanggal lengkap dan jam 24 jam: "D MMM YYYY, HH:mm" (contoh: "28 Okt 2026, 14:30")
 */
export function formatDateTime24(value?: Date | string | number | null): string {
  if (!value) return '-'
  const date = value instanceof Date ? value : new Date(value)
  if (isNaN(date.getTime())) return '-'

  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

/**
 * Format tanggal saja: "D MMM YYYY" (contoh: "28 Okt 2026")
 */
export function formatDateOnly(value?: Date | string | number | null): string {
  if (!value) return '-'
  const date = value instanceof Date ? value : new Date(value)
  if (isNaN(date.getTime())) return '-'

  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date)
}

/**
 * Format timer digital countdown dari jumlah detik sisa:
 * Jika >= 1 jam: "HH:mm:ss" (contoh: "01:30:00")
 * Jika < 1 jam: "mm:ss" (contoh: "25:40")
 */
export function formatTimerSeconds(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(safeSeconds / 3600)
  const minutes = Math.floor((safeSeconds % 3600) / 60)
  const seconds = safeSeconds % 60

  if (hours > 0) {
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

/**
 * Konversi Date / ISO string ke nilai yang kompatibel dengan <input type="datetime-local">
 * Menggunakan waktu lokal komputer tanpa pergeseran timezone (YYYY-MM-DDTHH:mm).
 */
export function toDatetimeLocalString(value?: Date | string | null): string {
  if (!value) return ''
  const date = value instanceof Date ? value : new Date(value)
  if (isNaN(date.getTime())) return ''

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')

  return `${year}-${month}-${day}T${hours}:${minutes}`
}

/**
 * Konversi nilai dari <input type="datetime-local"> ke waktu lokal sekolah
 * yang diparse backend menggunakan zona waktu aplikasi.
 */
export function fromDatetimeLocalString(value?: string | null): string | null {
  if (!value || !value.trim()) return null
  const date = new Date(value)
  if (isNaN(date.getTime())) return null

  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  const hours = String(date.getHours()).padStart(2, '0')
  const minutes = String(date.getMinutes()).padStart(2, '0')

  return `${year}-${month}-${day} ${hours}:${minutes}:00`
}
