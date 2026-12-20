import { config } from '../config'

export class ApiError extends Error {
  status: number
  body: unknown
  constructor(message: string, status: number, body: unknown) {
    super(message)
    this.status = status
    this.body = body
  }
}

const KEY = 'bo.session'

export interface Session {
  accessToken: string
  refreshToken: string
  user: { id: string; email: string; name?: string | null; isOwner?: boolean;siteId?:string }
  business: { id: string; name: string }
}

export function getSession(): Session | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Session) : null
  } catch {
    return null
  }
}

export function setSession(s: Session | null) {
  if (s) localStorage.setItem(KEY, JSON.stringify(s))
  else localStorage.removeItem(KEY)
  window.dispatchEvent(new Event('bo-session'))
}

async function refresh(): Promise<boolean> {
  const s = getSession()
  if (!s?.refreshToken) return false
  const res = await fetch(config.apiUrl + '/v1/auth/refresh', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken: s.refreshToken }),
  })
  if (!res.ok) return false
  const body = (await res.json()) as { accessToken: string; refreshToken: string }
  setSession({ ...s, accessToken: body.accessToken, refreshToken: body.refreshToken })
  return true
}

export async function request<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const s = getSession()
  const res = await fetch(config.apiUrl + path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(s ? { Authorization: 'Bearer ' + s.accessToken } : {}), ...(init.headers ?? {}) },
  })
  if (res.status === 401 && retry && s && (await refresh())) return request<T>(path, init, false)
  if (res.status === 401 && s) setSession(null)
  const text = await res.text()
  let body: unknown = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = text
  }
  if (!res.ok) {
    const b = body as { message?: string | string[] } | null
    const msg = Array.isArray(b?.message) ? b.message.join(', ') : (b?.message ?? res.statusText)
    throw new ApiError(msg, res.status, body)
  }
  return body as T
}

export const api = {
  get: <T>(p: string) => request<T>(p),
  post: <T>(p: string, body?: unknown) => request<T>(p, { method: 'POST', body: JSON.stringify(body ?? {}) }),
  put: <T>(p: string, body?: unknown) => request<T>(p, { method: 'PUT', body: JSON.stringify(body ?? {}) }),
  del: <T>(p: string) => request<T>(p, { method: 'DELETE' }),
  async download(p: string, filename: string) {
    const s = getSession()
    const res = await fetch(config.apiUrl + p, { headers: s ? { Authorization: 'Bearer ' + s.accessToken } : {} })
    if (!res.ok) throw new ApiError(res.statusText, res.status, null)
    const blob = await res.blob()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = filename
    a.click()
    URL.revokeObjectURL(a.href)
  },
}

export type Row = Record<string, any>

/** Money helpers: the API uses integer minor units. */
let defaultCurrency = 'GBP'
/** Sets the business currency used when money() is called without one. */
export function setDefaultCurrency(c: string) {
  if (/^[A-Z]{3}$/.test(c)) defaultCurrency = c
}
export const money = (minor: number | null | undefined, currency?: string) =>
  minor === null || minor === undefined ? '' : new Intl.NumberFormat('en-GB', { style: 'currency', currency: currency ?? defaultCurrency }).format(minor / 100)
export const toMinor = (major: string | number) => Math.round(Number(major) * 100)
export const toMajor = (minor: number | null | undefined) => (minor === null || minor === undefined ? '' : (minor / 100).toFixed(2))
