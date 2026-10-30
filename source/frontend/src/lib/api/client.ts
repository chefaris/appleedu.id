const API_ORIGIN = String(import.meta.env.VITE_API_ORIGIN ?? '').replace(/\/$/, '')
const RESOLVED_API_ORIGIN = (() => {
  if (!API_ORIGIN) return ''

  const apiUrl = new URL(API_ORIGIN, window.location.origin)
  if (apiUrl.hostname === 'localhost' && window.location.hostname.endsWith('.localhost')) {
    apiUrl.hostname = window.location.hostname
  }

  return apiUrl.origin
})()
const API_BASE_URL = `${RESOLVED_API_ORIGIN}/api/v1`

type RequestOptions = RequestInit

export class ApiError extends Error {
  status: number
  data: unknown

  constructor(message: string, status: number, data: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.data = data
  }
}

function getCookie(name: string) {
  const encoded = `${encodeURIComponent(name)}=`
  const value = document.cookie
    .split('; ')
    .find((row) => row.startsWith(encoded))
    ?.slice(encoded.length)

  return value ? decodeURIComponent(value) : null
}

let csrfPromise: Promise<void> | null = null

export async function ensureCsrfCookie() {
  // If Sanctum already issued a token, do not make another round trip.
  if (getCookie('XSRF-TOKEN')) return
  if (csrfPromise) return csrfPromise

  csrfPromise = (async () => {
    try {
      const response = await fetch(`${RESOLVED_API_ORIGIN}/sanctum/csrf-cookie`, {
        method: 'GET',
        credentials: 'include',
        headers: { Accept: 'application/json' },
      })

      if (!response.ok && response.status !== 204) {
        throw new ApiError('Gagal menyiapkan sesi keamanan.', response.status, null)
      }
    } catch (cause) {
      if (cause instanceof ApiError) throw cause
      throw new ApiError(
        'Backend appleEdu belum terhubung. Periksa koneksi server appleEdu.',
        0,
        cause,
      )
    }
  })()

  try {
    await csrfPromise
  } finally {
    csrfPromise = null
  }
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers)
  headers.set('Accept', 'application/json')

  if (options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  const method = (options.method ?? 'GET').toUpperCase()
  const mutating = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)

  if (mutating) {
    const xsrfToken = getCookie('XSRF-TOKEN')
    if (xsrfToken) headers.set('X-XSRF-TOKEN', xsrfToken)
  }

  let response: Response

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      credentials: 'include',
    })
  } catch (cause) {
    throw new ApiError(
      'Backend appleEdu belum terhubung. Periksa koneksi server appleEdu.',
      0,
      cause,
    )
  }

  const data = response.status === 204 ? null : await response.json().catch(() => null)

  if (!response.ok) {
    const errObj = typeof data === 'object' && data ? (data as Record<string, unknown>) : null
    let message = ''

    if (errObj?.errors && typeof errObj.errors === 'object') {
      const errList = Object.values(errObj.errors as Record<string, unknown[]>)
      const firstErr = errList.find((v) => Array.isArray(v) && v.length > 0)?.[0]
      if (firstErr) message = String(firstErr)
    }

    if (!message && errObj?.message) {
      message = String(errObj.message)
    }

    if (!message) {
      message = response.status === 401 ? 'Sesi Anda telah berakhir. Silakan login kembali.' : 'Request gagal'
    }

    throw new ApiError(message, response.status, data)
  }

  return data as T
}
