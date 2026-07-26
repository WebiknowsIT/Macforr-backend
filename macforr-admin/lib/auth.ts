import { NextResponse } from 'next/server'

import { getServerApiBaseUrl } from '@/lib/api-config'
import type { AdminLoginPayload, AdminSessionUser } from '@/types/auth'

export const ACCESS_TOKEN_COOKIE = 'admin_access_token'
export const REFRESH_TOKEN_COOKIE = 'admin_refresh_token'

const ACCESS_TOKEN_MAX_AGE = 60 * 15
const REFRESH_TOKEN_MAX_AGE = 60 * 60 * 24 * 7
const AUTH_REQUEST_TIMEOUT_MS = 8000

type AdminLoginResponse = {
  success: boolean
  message: string
  data: AdminLoginPayload
}

type RefreshTokenResponse = {
  success: boolean
  message: string
  data: {
    accessToken: string
    refreshToken?: string
  }
}

type AdminProfileResponse = {
  success: boolean
  message: string
  data: AdminSessionUser
}

type BackendError = {
  success?: boolean
  message?: string
}

export class AuthApiError extends Error {
  status: number

  constructor(message: string, status = 500) {
    super(message)
    this.name = 'AuthApiError'
    this.status = status
  }
}

/**
 * Secure cookies are only sent over HTTPS. `next start` sets NODE_ENV=production,
 * which previously forced Secure and broke auth on http://localhost / LAN IPs.
 * Set AUTH_COOKIE_SECURE=true behind HTTPS in production.
 */
function shouldUseSecureCookies() {
  if (process.env.AUTH_COOKIE_SECURE === 'true') return true
  if (process.env.AUTH_COOKIE_SECURE === 'false') return false
  return process.env.NODE_ENV === 'production'
}

function getCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: shouldUseSecureCookies(),
    path: '/',
    maxAge,
  }
}

async function parseBackendResponse<T>(response: Response): Promise<T> {
  const payload = (await response.json().catch(() => null)) as
    | (T & BackendError)
    | null

  if (!response.ok) {
    throw new AuthApiError(
      payload?.message || 'Authentication request failed',
      response.status
    )
  }

  if (!payload) {
    throw new AuthApiError('Empty response from authentication service', 502)
  }

  return payload as T
}

async function fetchAuthEndpoint(path: string, init: RequestInit) {
  const apiBaseUrl = getServerApiBaseUrl()

  try {
    return await fetch(`${apiBaseUrl}${path}`, {
      ...init,
      cache: 'no-store',
      signal: AbortSignal.timeout(AUTH_REQUEST_TIMEOUT_MS),
    })
  } catch (error) {
    if (error instanceof AuthApiError) {
      throw error
    }

    if (error instanceof Error && error.name === 'TimeoutError') {
      throw new AuthApiError(
        `Authentication service timed out after ${AUTH_REQUEST_TIMEOUT_MS / 1000}s. Check AUTH_API_BASE_URL or backend availability.`,
        408
      )
    }

    throw new AuthApiError(
      `Unable to reach authentication service at ${apiBaseUrl}. Check AUTH_API_BASE_URL or start the backend.`,
      503
    )
  }
}

export async function loginAdmin(identifier: string, password: string) {
  const response = await fetchAuthEndpoint('/admin/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ identifier, password }),
  })

  return parseBackendResponse<AdminLoginResponse>(response)
}

export async function refreshAdminAccessToken(refreshToken: string) {
  const response = await fetchAuthEndpoint('/admin/refresh-token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ refreshToken }),
  })

  return parseBackendResponse<RefreshTokenResponse>(response)
}

export async function getAdminProfile(accessToken: string) {
  const response = await fetchAuthEndpoint('/admin/profile', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  })

  return parseBackendResponse<AdminProfileResponse>(response)
}

export async function logoutAdmin(
  refreshToken?: string,
  accessToken?: string
) {
  const response = await fetchAuthEndpoint('/admin/logout', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: JSON.stringify(refreshToken ? { refreshToken } : {}),
  })

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as BackendError | null
    throw new AuthApiError(payload?.message || 'Logout failed', response.status)
  }
}

export function applyAuthCookies(
  response: NextResponse,
  tokens: { accessToken: string; refreshToken?: string }
) {
  response.cookies.set(
    ACCESS_TOKEN_COOKIE,
    tokens.accessToken,
    getCookieOptions(ACCESS_TOKEN_MAX_AGE)
  )

  if (tokens.refreshToken) {
    response.cookies.set(
      REFRESH_TOKEN_COOKIE,
      tokens.refreshToken,
      getCookieOptions(REFRESH_TOKEN_MAX_AGE)
    )
  }
}

export function clearAuthCookies(response: NextResponse) {
  response.cookies.delete(ACCESS_TOKEN_COOKIE)
  response.cookies.delete(REFRESH_TOKEN_COOKIE)
}

function decodeJwtPayload(token: string) {
  const [, payload] = token.split('.')

  if (!payload) {
    return null
  }

  try {
    const normalized = payload.replace(/-/g, '+').replace(/_/g, '/')
    const padded = normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '=')
    const decoded = Buffer.from(padded, 'base64').toString('utf-8')
    return JSON.parse(decoded) as { exp?: number }
  } catch {
    return null
  }
}

export function hasUsableAccessToken(token?: string) {
  if (!token) {
    return false
  }

  const payload = decodeJwtPayload(token)

  if (!payload?.exp) {
    return false
  }

  const nowInSeconds = Math.floor(Date.now() / 1000)
  return payload.exp > nowInSeconds + 30
}
