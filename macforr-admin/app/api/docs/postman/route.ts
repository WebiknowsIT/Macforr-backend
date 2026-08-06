import { getServerApiBaseUrl } from '@/lib/api-config'

const FILENAME = 'Macforr-Backend.postman_collection.json'

/**
 * Public download for the latest Postman collection.
 * Proxies Express so this URL works when LiteSpeed sends /api/docs to Next.
 */
export async function GET() {
  try {
    const upstream = await fetch(`${getServerApiBaseUrl()}/docs/postman`, {
      cache: 'no-store',
    })

    if (!upstream.ok) {
      const message = await upstream.text()
      return Response.json(
        {
          success: false,
          message: message || 'Postman collection unavailable from API.',
          data: [],
        },
        { status: upstream.status }
      )
    }

    const body = await upstream.arrayBuffer()

    return new Response(body, {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="${FILENAME}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to download Postman collection.'
    return Response.json(
      { success: false, message, data: [] },
      { status: 502 }
    )
  }
}
