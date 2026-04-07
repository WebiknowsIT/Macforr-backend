import { type NextRequest, NextResponse } from 'next/server'

import {
  ACCESS_TOKEN_COOKIE,
  applyAuthCookies,
  clearAuthCookies,
  hasUsableAccessToken,
  REFRESH_TOKEN_COOKIE,
  refreshAdminAccessToken,
} from '@/lib/auth'
import { clearAdminSessionCookie } from '@/lib/admin-session'
import { isProtectedRoute } from '@/lib/auth-routes'

async function tryRefreshSession(
  request: NextRequest,
  response: NextResponse
) {
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value

  if (!refreshToken) {
    return null
  }

  try {
    const payload = await refreshAdminAccessToken(refreshToken)
    applyAuthCookies(response, {
      accessToken: payload.data.accessToken,
      refreshToken: payload.data.refreshToken,
    })
    return response
  } catch {
    clearAuthCookies(response)
    clearAdminSessionCookie(response)
    return null
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl
  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value
  const hasAccess = hasUsableAccessToken(accessToken)
  const loginUrl = new URL('/login', request.url)
  const dashboardUrl = new URL('/dashboard', request.url)

  if (pathname === '/login') {
    if (hasAccess) {
      return NextResponse.redirect(dashboardUrl)
    }

    if (refreshToken) {
      const response = NextResponse.redirect(dashboardUrl)
      const refreshed = await tryRefreshSession(request, response)

      if (refreshed) {
        return refreshed
      }
    }

    return NextResponse.next()
  }

  if (!isProtectedRoute(pathname)) {
    return NextResponse.next()
  }

  if (hasAccess) {
    return NextResponse.next()
  }

  if (refreshToken) {
    const response = NextResponse.next()
    const refreshed = await tryRefreshSession(request, response)

    if (refreshed) {
      return refreshed
    }
  }

  const response = NextResponse.redirect(loginUrl)
  clearAuthCookies(response)
  clearAdminSessionCookie(response)
  return response
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)'],
}
