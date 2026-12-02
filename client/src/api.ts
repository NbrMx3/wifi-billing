const defaultApiUrl = import.meta.env.DEV
  ? 'http://localhost:4000'
  : 'https://wifi-billing-eeg3.onrender.com'
const configuredApiUrl = import.meta.env.VITE_API_URL?.trim()

function resolveApiBaseUrl() {
  if (!configuredApiUrl) return defaultApiUrl
  try {
    const configuredOrigin = new URL(configuredApiUrl, window.location.origin).origin
    if (import.meta.env.PROD && configuredOrigin === window.location.origin) {
      return defaultApiUrl
    }
    return configuredApiUrl.replace(/\/+$/, '')
  } catch {
    return defaultApiUrl
  }
}

const apiBaseUrl = resolveApiBaseUrl()

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH'
  body?: unknown
  token?: string
  ticketCode?: string
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}) {
  if (!apiBaseUrl) {
    throw new Error('The API URL is not configured. Set VITE_API_URL in the frontend deployment.')
  }

  const headers: Record<string, string> = {}
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  if (options.token) headers.Authorization = `Bearer ${options.token}`
  if (options.ticketCode) headers['X-Support-Ticket'] = options.ticketCode

  let response: Response
  try {
    response = await fetch(`${apiBaseUrl}/api${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  } catch {
    throw new Error('The service is unreachable. Check your connection and try again.')
  }

  const result: unknown = await response.json().catch(() => null)
  const data = typeof result === 'object' && result !== null
    ? result as Record<string, unknown>
    : null
  if (!response.ok) {
    throw new Error(typeof data?.error === 'string' ? data.error : `Request failed (${response.status}).`)
  }
  return result as T
}
