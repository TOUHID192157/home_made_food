const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api/v1').replace(/\/$/, '')
const ACCESS_TOKEN_KEY = 'hmf_access_token'

export type ApiUser = { id: string; name: string; email: string; role: string; status: 'active' | 'pending' | 'suspended' }
type TokenResponse = { access_token: string; expires_in: number; user: ApiUser }

export class ApiError extends Error {
  readonly status: number
  constructor(message: string, status: number) { super(message); this.status = status; this.name = 'ApiError' }
}

export function getAccessToken(): string | null { return sessionStorage.getItem(ACCESS_TOKEN_KEY) }
function setAccessToken(token: string | null) {
  if (token) sessionStorage.setItem(ACCESS_TOKEN_KEY, token)
  else sessionStorage.removeItem(ACCESS_TOKEN_KEY)
}

async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const body = await response.json().catch(() => ({})) as { detail?: string }
    throw new ApiError(body.detail || `Request failed (${response.status})`, response.status)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export async function authenticate(path: '/auth/login' | '/auth/register', payload: Record<string, unknown>): Promise<ApiUser> {
  const response = await fetch(`${API_BASE_URL}${path}`, { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
  const result = await parseResponse<TokenResponse>(response)
  setAccessToken(result.access_token)
  return result.user
}

export async function restoreSession(): Promise<ApiUser | null> {
  const response = await fetch(`${API_BASE_URL}/auth/refresh`, { method: 'POST', credentials: 'include' })
  if (!response.ok) { setAccessToken(null); return null }
  const result = await parseResponse<TokenResponse>(response)
  setAccessToken(result.access_token)
  return result.user
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json')
  const token = getAccessToken()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  let response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers, credentials: 'include' })
  if (response.status === 401 && !path.startsWith('/auth/')) {
    const restored = await fetch(`${API_BASE_URL}/auth/refresh`, { method: 'POST', credentials: 'include' })
    if (restored.ok) {
      const result = await parseResponse<TokenResponse>(restored)
      setAccessToken(result.access_token)
      headers.set('Authorization', `Bearer ${result.access_token}`)
      response = await fetch(`${API_BASE_URL}${path}`, { ...init, headers, credentials: 'include' })
    } else {
      setAccessToken(null)
      window.dispatchEvent(new Event('hmf:auth-expired'))
    }
  }
  return parseResponse<T>(response)
}

export async function clearSession(): Promise<void> {
  try {
    const response = await fetch(`${API_BASE_URL}/auth/logout`, { method: 'POST', credentials: 'include' })
    await parseResponse<void>(response)
  }
  finally { setAccessToken(null) }
}
