type ApiClientOptions = RequestInit & {
  timeoutMs?: number
}

const DEFAULT_TIMEOUT_MS = 10000

export class ApiClientError extends Error {
  status: number

  constructor(message: string, status = 500) {
    super(message)
    this.name = 'ApiClientError'
    this.status = status
  }
}

function getRequestUrl(input: RequestInfo | URL) {
  if (typeof input === 'string') return input
  if (input instanceof URL) return input.toString()
  return input.url
}

function shouldSkipLoginRedirect(input: RequestInfo | URL) {
  const url = getRequestUrl(input)
  return (
    url.includes('/api/auth/login') ||
    url.includes('/api/auth/logout') ||
    url.includes('/api/auth/session')
  )
}

/**
 * Clear local session cookies then hard-redirect to login.
 * Used when API requests time out so proxy does not bounce back to dashboard.
 */
export async function redirectToLoginOnTimeout() {
  if (typeof window === 'undefined') return
  if (window.location.pathname.startsWith('/login')) return

  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
      signal: AbortSignal.timeout(3000),
    })
  } catch {
    // Ignore — still redirect so the user can re-authenticate.
  }

  window.location.assign('/login')
}

/**
 * Shared browser JSON client for same-origin Next BFF calls (`/api/...`).
 * Uses credentials so httpOnly session cookies are always included.
 */
export async function requestJson<T>(
  input: RequestInfo | URL,
  options: ApiClientOptions = {}
) {
  const { timeoutMs = DEFAULT_TIMEOUT_MS, headers, ...init } = options

  let response: Response

  try {
    response = await fetch(input, {
      ...init,
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      if (!shouldSkipLoginRedirect(input)) {
        void redirectToLoginOnTimeout()
      }
      throw new ApiClientError('Request timed out. Please try again.', 408)
    }

    throw new ApiClientError('Unable to connect to the server.', 503)
  }

  const payload = (await response.json().catch(() => null)) as
    | ({ message?: string } & T)
    | null

  if (!response.ok || !payload) {
    throw new ApiClientError(
      payload?.message || 'Request failed. Please try again.',
      response.status
    )
  }

  return payload as T
}

export type { ApiClientOptions }
