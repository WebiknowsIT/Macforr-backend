import { cookies } from 'next/headers'

import { ACCESS_TOKEN_COOKIE } from '@/lib/auth'

const API_BASE_URL =
  process.env.AUTH_API_BASE_URL ??
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://localhost:8000/api'

type BackendErrorPayload = {
  message?: string
}

export class AdminBackendError extends Error {
  status: number

  constructor(message: string, status = 500) {
    super(message)
    this.name = 'AdminBackendError'
    this.status = status
  }
}

function buildUrl(path: string, searchParams?: URLSearchParams) {
  const query = searchParams?.toString()
  return `${API_BASE_URL}${path}${query ? `?${query}` : ''}`
}

export async function adminBackendRequest<T>(
  path: string,
  init: RequestInit = {},
  searchParams?: URLSearchParams
) {
  const cookieStore = await cookies()
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value

  if (!accessToken) {
    throw new AdminBackendError('Unauthorized', 401)
  }

  let response: Response

  try {
    response = await fetch(buildUrl(path, searchParams), {
      ...init,
      headers: {
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers ?? {}),
        Authorization: `Bearer ${accessToken}`,
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(10000),
    })
  } catch (error) {
    if (error instanceof Error && error.name === 'TimeoutError') {
      throw new AdminBackendError('Request timed out. Please try again.', 408)
    }

    throw new AdminBackendError('Unable to connect to the backend.', 503)
  }

  const payload = (await response.json().catch(() => null)) as
    | (T & BackendErrorPayload)
    | null

  if (!response.ok || !payload) {
    throw new AdminBackendError(
      payload?.message || 'Backend request failed.',
      response.status
    )
  }

  return payload as T
}
