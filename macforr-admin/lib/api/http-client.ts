'use client'

export type ApiRequestOptions = RequestInit & {
  timeoutMs?: number
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status = 500) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

export async function apiRequest<T>(
  input: RequestInfo | URL,
  options: ApiRequestOptions = {}
) {
  const { timeoutMs = 10000, headers, ...init } = options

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
      throw new ApiError('Request timed out. Please try again.', 408)
    }
    throw new ApiError('Unable to connect to the server.', 503)
  }

  const payload = (await response.json().catch(() => null)) as
    | ({ message?: string } & T)
    | null

  if (!response.ok || !payload) {
    throw new ApiError(
      payload?.message || 'Request failed. Please try again.',
      response.status
    )
  }

  return payload as T
}
