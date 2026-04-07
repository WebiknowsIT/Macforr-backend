import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

import {
  applyAuthCookies,
  AuthApiError,
  REFRESH_TOKEN_COOKIE,
  refreshAdminAccessToken,
} from '@/lib/auth'

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies()
    const body = (await request
      .json()
      .catch(() => null)) as { refreshToken?: string } | null
    const refreshToken =
      body?.refreshToken || cookieStore.get(REFRESH_TOKEN_COOKIE)?.value

    if (!refreshToken) {
      return NextResponse.json(
        { success: false, message: 'Refresh token is required' },
        { status: 400 }
      )
    }

    const payload = await refreshAdminAccessToken(refreshToken)
    const response = NextResponse.json({
      success: true,
      message: payload.message,
    })

    applyAuthCookies(response, {
      accessToken: payload.data.accessToken,
      refreshToken: payload.data.refreshToken,
    })

    return response
  } catch (error) {
    const status = error instanceof AuthApiError ? error.status : 500

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : 'Unable to refresh session',
      },
      { status }
    )
  }
}
