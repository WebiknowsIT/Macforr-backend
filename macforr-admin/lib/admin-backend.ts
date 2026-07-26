import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'

import { getServerApiBaseUrl } from '@/lib/api-config'
import { ACCESS_TOKEN_COOKIE } from '@/lib/auth'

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
  return `${getServerApiBaseUrl()}${path}${query ? `?${query}` : ''}`
}

/**
 * Whitelist query keys from the incoming Next request (behavior-preserving).
 * Only keys present on the request are forwarded.
 */
export function getSearchParams(
  request: NextRequest,
  allowedKeys: readonly string[]
): URLSearchParams {
  const params = new URLSearchParams()

  for (const key of allowedKeys) {
    const value = request.nextUrl.searchParams.get(key)
    if (value !== null) {
      params.set(key, value)
    }
  }

  return params
}

/** Standard BFF error JSON used by all admin proxy routes. */
export function toAdminBackendErrorResponse(
  error: unknown,
  fallbackMessage: string
): NextResponse {
  const status = error instanceof AdminBackendError ? error.status : 500

  return NextResponse.json(
    {
      success: false,
      message: error instanceof Error ? error.message : fallbackMessage,
    },
    { status }
  )
}

/**
 * Run an adminBackendRequest (or equivalent) and return JSON / error response.
 * Callers control Express path, method, body, and whether params are awaited
 * inside or outside the execute callback (preserves prior try-boundary behavior).
 */
export async function proxyAdminJson<T>(
  execute: () => Promise<T>,
  fallbackMessage: string
): Promise<NextResponse> {
  try {
    const payload = await execute()
    return NextResponse.json(payload)
  } catch (error) {
    return toAdminBackendErrorResponse(error, fallbackMessage)
  }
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

  const headers = new Headers(init.headers)

  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }

  headers.set('Authorization', `Bearer ${accessToken}`)

  let response: Response

  try {
    response = await fetch(buildUrl(path, searchParams), {
      ...init,
      headers,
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
