import { NextRequest } from 'next/server'

import { getServerApiBaseUrl } from '@/lib/api-config'

/**
 * Public metadata for the Postman collection download.
 */
export async function GET(request: NextRequest) {
  try {
    const upstream = await fetch(`${getServerApiBaseUrl()}/docs/postman/info`, {
      cache: 'no-store',
    })
    const payload = await upstream.json().catch(() => null)

    if (!upstream.ok || !payload) {
      return Response.json(
        {
          success: false,
          message: 'Postman collection info unavailable from API.',
          data: [],
        },
        { status: upstream.status || 502 }
      )
    }

    const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
    const proto = request.headers.get('x-forwarded-proto') || 'https'
    const publicBase = host ? `${proto}://${host}` : null

    if (publicBase && payload?.data) {
      payload.data.downloadUrl = `${publicBase}/api/docs/postman`
      payload.data.infoUrl = `${publicBase}/api/docs/postman/info`
      payload.data.rawUrl = `${publicBase}/api/docs/postman`
    }

    return Response.json(payload, { status: 200 })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to load Postman collection info.'
    return Response.json(
      { success: false, message, data: [] },
      { status: 502 }
    )
  }
}
