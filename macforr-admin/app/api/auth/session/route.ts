import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'

import { getAdminProfile, ACCESS_TOKEN_COOKIE } from '@/lib/auth'
import { getAdminSessionFromCookies } from '@/lib/admin-session'

export async function GET() {
  const cookieStore = await cookies()
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value
  let user = null

  if (accessToken) {
    try {
      const profile = await getAdminProfile(accessToken)
      user = profile.data
    } catch {
      user = null
    }
  }

  if (!user) {
    user = await getAdminSessionFromCookies()
  }

  return NextResponse.json({
    success: true,
    message: user ? 'Session loaded' : 'No active session',
    user,
  })
}
