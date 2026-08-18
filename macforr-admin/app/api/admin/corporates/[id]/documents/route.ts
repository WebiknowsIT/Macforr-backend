import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'

import { getServerApiBaseUrl } from '@/lib/api-config'
import { ACCESS_TOKEN_COOKIE } from '@/lib/auth'
import { AdminBackendError } from '@/lib/admin-backend'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function POST(request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params
    const cookieStore = await cookies()
    const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value

    if (!accessToken) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 })
    }

    const formData = await request.formData()

    const response = await fetch(
      `${getServerApiBaseUrl()}/admin/corporates/${id}/documents`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
        body: formData,
        cache: 'no-store',
        signal: AbortSignal.timeout(30000),
      }
    )

    const payload = await response.json().catch(() => null)

    if (!response.ok || !payload) {
      return NextResponse.json(
        {
          success: false,
          message: payload?.message || 'Unable to upload document.',
        },
        { status: response.status || 500 }
      )
    }

    return NextResponse.json(payload, { status: response.status })
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Unable to upload document.',
      },
      { status }
    )
  }
}
