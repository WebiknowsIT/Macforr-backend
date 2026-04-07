import { NextResponse } from 'next/server'

import { getAdminSessionFromCookies } from '@/lib/admin-session'

export async function GET() {
  const user = await getAdminSessionFromCookies()

  return NextResponse.json({
    success: true,
    message: user ? 'Session loaded' : 'No active session',
    user,
  })
}
