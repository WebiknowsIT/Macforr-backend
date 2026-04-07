import { NextResponse } from 'next/server'

import { applyAdminSessionCookie } from '@/lib/admin-session'
import { applyAuthCookies, AuthApiError, loginAdmin } from '@/lib/auth'

export async function POST(request: Request) {
  try {
    const { identifier, password } = (await request.json()) as {
      identifier?: string
      password?: string
    }

    if (!identifier || !password) {
      return NextResponse.json(
        { success: false, message: 'Identifier and password are required' },
        { status: 400 }
      )
    }

    const payload = await loginAdmin(identifier, password)
    const response = NextResponse.json({
      success: true,
      message: payload.message,
      user: payload.data.user,
    })

    applyAuthCookies(response, {
      accessToken: payload.data.accessToken,
      refreshToken: payload.data.refreshToken,
    })
    applyAdminSessionCookie(response, payload.data.user)

    return response
  } catch (error) {
    const status = error instanceof AuthApiError ? error.status : 500

    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : 'Unable to complete login',
      },
      { status }
    )
  }
}
