import fs from 'fs'
import path from 'path'

import { NextRequest, NextResponse } from 'next/server'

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
      // ignore
    }
  }
  return null
}

function isLocalHost(host: string | null): boolean {
  if (!host) return true
  const h = host.split(':')[0].toLowerCase()
  return h === 'localhost' || h === '127.0.0.1' || h === '::1'
}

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

    if (looksPublic) return 'http://127.0.0.1:5000/api'
    if (host === 'localhost' || host === '::1') url.hostname = '127.0.0.1'
    return url.toString().replace(/\/$/, '')
  } catch {
    return 'http://127.0.0.1:5000/api'
  }
}

function jsonDownloadResponse(body: Buffer | ArrayBuffer) {
  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${FILENAME}"`,
      'Cache-Control': 'no-store',
    },
  })
}

/**
 * Always returns Macforr-Backend.postman_collection.json for Postman Import.
 * On live: redirect to Express /api/investor/docs/postman (real .json download).
 * Locally: serve monorepo file or proxy 127.0.0.1:5000.
 */
export async function GET(request: NextRequest) {
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
  const proto = request.headers.get('x-forwarded-proto') || 'http'

  // Live: LiteSpeed owns /api/investor → Express file download (no proxy hang).
  if (!isLocalHost(host)) {
    return NextResponse.redirect(
      `${proto}://${host}/api/investor/docs/postman`,
      302
    )
  }

  try {
    const filePath = resolvePostmanPath()
    if (filePath) {
      return jsonDownloadResponse(fs.readFileSync(filePath))
    }

    const base = getInternalApiBaseUrl()
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), UPSTREAM_TIMEOUT_MS)
    try {
      const upstream = await fetch(`${base}/investor/docs/postman`, {
        cache: 'no-store',
        signal: ac.signal,
      })
      if (!upstream.ok) {
        throw new Error(`Upstream returned ${upstream.status}`)
      }
      return jsonDownloadResponse(await upstream.arrayBuffer())
    } finally {
      clearTimeout(timer)
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to download Postman collection.'
    return Response.json(
      {
        success: false,
        message,
        hint: 'Open http://127.0.0.1:5000/api/investor/docs/postman or start Express on :5000',
        data: [],
      },
      { status: 502 }
    )
  }
}
