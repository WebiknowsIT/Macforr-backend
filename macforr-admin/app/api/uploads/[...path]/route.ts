import { NextRequest, NextResponse } from 'next/server'

import { getServerApiBaseUrl } from '@/lib/api-config'

type RouteContext = {
  params: Promise<{ path: string[] }>
}

/**
 * Live: browser loads /api/uploads/... (same host as admin).
 * LiteSpeed/Next own /api/* for the admin app, so this BFF proxies
 * files from Express static storage at http://127.0.0.1:5000/uploads/...
 */
function getInternalUploadsOrigin(): string {
  let base: string
  try {
    base = getServerApiBaseUrl()
  } catch {
    return 'http://127.0.0.1:5000'
  }

  try {
    const url = new URL(base)
    const host = url.hostname.toLowerCase()
    const isLoopback = host === 'localhost' || host === '127.0.0.1' || host === '::1'
    const looksPublic =
      host.includes('webiknows') ||
      host.includes('macforr') ||
      (!isLoopback && url.protocol === 'https:')

    if (looksPublic) return 'http://127.0.0.1:5000'
    if (host === 'localhost' || host === '::1') url.hostname = '127.0.0.1'
    return `${url.protocol}//${url.host}`
  } catch {
    return 'http://127.0.0.1:5000'
  }
}

export async function GET(_request: NextRequest, context: RouteContext) {
  const { path: segments } = await context.params

  if (!segments?.length) {
    return NextResponse.json({ success: false, message: 'Not found' }, { status: 404 })
  }

  if (segments.some((part) => part === '..' || part.includes('\\') || part.includes('\0'))) {
    return NextResponse.json({ success: false, message: 'Invalid path' }, { status: 400 })
  }

  const relativePath = segments.map(encodeURIComponent).join('/')
  const upstreamUrl = `${getInternalUploadsOrigin()}/uploads/${relativePath}`

  try {
    const upstream = await fetch(upstreamUrl, {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    })

    if (!upstream.ok || !upstream.body) {
      return NextResponse.json(
        {
          success: false,
          message: 'Upload file not found on storage',
          upstream: upstreamUrl,
          status: upstream.status,
        },
        { status: upstream.status === 404 ? 404 : 502 }
      )
    }

    const contentType = upstream.headers.get('content-type') || 'application/octet-stream'
    const contentLength = upstream.headers.get('content-length')
    const headers = new Headers({
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=86400',
    })
    if (contentLength) headers.set('Content-Length', contentLength)

    return new NextResponse(upstream.body, { status: 200, headers })
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: 'Unable to reach upload storage.',
        detail: error instanceof Error ? error.message : 'unknown',
      },
      { status: 503 }
    )
  }
}
