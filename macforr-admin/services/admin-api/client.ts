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
