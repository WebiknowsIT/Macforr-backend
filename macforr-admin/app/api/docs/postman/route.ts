import fs from 'fs'
import path from 'path'

import { getServerApiBaseUrl } from '@/lib/api-config'

const FILENAME = 'Macforr-Backend.postman_collection.json'
const UPSTREAM_TIMEOUT_MS = 5000

function resolvePostmanPath(): string | null {
  const fromEnv = process.env.POSTMAN_COLLECTION_PATH?.trim()
  const candidates = [
    fromEnv,
    path.join(process.cwd(), 'postman', FILENAME),
    path.join(process.cwd(), '..', 'macforr-backend', 'postman', FILENAME),
    path.join(process.cwd(), '..', 'postman', FILENAME),
  ].filter(Boolean) as string[]

  for (const candidate of candidates) {
    try {
      if (fs.existsSync(candidate)) return candidate
    } catch {
      // ignore path access errors
    }
  }
  return null
}

/**
 * Next must call Express on loopback only.
 * Public AUTH_API_BASE_URL causes a proxy loop → LiteSpeed "Request Timeout".
 */
function getInternalApiBaseUrl(): string {
  let base: string
  try {
    base = getServerApiBaseUrl()
  } catch {
    return 'http://127.0.0.1:5000/api'
  }

  try {
    const url = new URL(base)
    const host = url.hostname.toLowerCase()
    const isLoopback = host === 'localhost' || host === '127.0.0.1' || host === '::1'
    const looksPublic =
      host.includes('webiknows') ||
      host.includes('macforr') ||
      (!isLoopback && url.protocol === 'https:')

    if (looksPublic) {
      return 'http://127.0.0.1:5000/api'
    }

    if (host === 'localhost' || host === '::1') {
      url.hostname = '127.0.0.1'
    }

    return url.toString().replace(/\/$/, '')
  } catch {
    return 'http://127.0.0.1:5000/api'
  }
}

async function fetchUpstreamCollection(): Promise<ArrayBuffer> {
  const base = getInternalApiBaseUrl()
  const paths = ['/docs/postman', '/investor/docs/postman', '/corporate/docs/postman']

  let lastError: Error | null = null
  for (const p of paths) {
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), UPSTREAM_TIMEOUT_MS)
    try {
      const upstream = await fetch(`${base}${p}`, {
        cache: 'no-store',
        signal: ac.signal,
      })
      if (!upstream.ok) {
        lastError = new Error(`Upstream ${p} returned ${upstream.status}`)
        continue
      }
      return await upstream.arrayBuffer()
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error))
    } finally {
      clearTimeout(timer)
    }
  }

  throw lastError || new Error('Unable to reach Postman collection upstream.')
}

/**
 * Public download for the latest Postman collection.
 * Prefer local file; otherwise proxy Express on 127.0.0.1 (never the public host).
 */
export async function GET() {
  try {
    const filePath = resolvePostmanPath()
    if (filePath) {
      const body = fs.readFileSync(filePath)
      return new Response(body, {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': `attachment; filename="${FILENAME}"`,
          'Cache-Control': 'no-store',
        },
      })
    }

    const body = await fetchUpstreamCollection()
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
      {
        success: false,
        message,
        hint: 'Use /api/investor/docs/postman (Express) or set POSTMAN_COLLECTION_PATH / AUTH_API_BASE_URL=http://127.0.0.1:5000/api',
        data: [],
      },
      { status: 502 }
    )
  }
}
