import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

import type { AdminSessionUser } from '@/types/auth'

export const ADMIN_SESSION_COOKIE = 'admin_session'

const SESSION_MAX_AGE = 60 * 60 * 24 * 7

function shouldUseSecureCookies() {
  if (process.env.AUTH_COOKIE_SECURE === 'true') return true
  if (process.env.AUTH_COOKIE_SECURE === 'false') return false
  return process.env.NODE_ENV === 'production'
}

function getCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: shouldUseSecureCookies(),
    path: '/',
    maxAge: SESSION_MAX_AGE,
  }
}

function encodeSession(user: AdminSessionUser) {
  return Buffer.from(JSON.stringify(user), 'utf-8').toString('base64url')
}

function decodeSession(value: string) {
  try {
    const decoded = Buffer.from(value, 'base64url').toString('utf-8')
    return JSON.parse(decoded) as AdminSessionUser
  } catch {
    return null
  }
}

export function applyAdminSessionCookie(
  response: NextResponse,
  user: AdminSessionUser
) {
  response.cookies.set(ADMIN_SESSION_COOKIE, encodeSession(user), getCookieOptions())
}

export function clearAdminSessionCookie(response: NextResponse) {
  response.cookies.delete(ADMIN_SESSION_COOKIE)
}

export async function getAdminSessionFromCookies() {
  const cookieStore = await cookies()
  const encoded = cookieStore.get(ADMIN_SESSION_COOKIE)?.value

  if (!encoded) {
    return null
  }

  return decodeSession(encoded)
}
