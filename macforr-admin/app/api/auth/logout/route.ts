import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

import { clearAdminSessionCookie } from '@/lib/admin-session'
import {
  ACCESS_TOKEN_COOKIE,
  clearAuthCookies,
  logoutAdmin,
  REFRESH_TOKEN_COOKIE,
} from '@/lib/auth'

export async function POST() {
  const response = NextResponse.json({
    success: true,
    message: 'Logged out successfully',
  })

  // Clear local cookies first so a hung backend cannot block logout / timeout redirect.
  clearAuthCookies(response)
  clearAdminSessionCookie(response)

  try {
    const cookieStore = await cookies()
    const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value
    const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value

    await logoutAdmin(refreshToken, accessToken)
  } catch {
    // Upstream logout is best-effort.
  }

  return response
}
