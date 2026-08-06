import fs from 'fs'
import path from 'path'

import { NextRequest } from 'next/server'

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

/**
 * Public metadata for the Postman collection download.
 */
export async function GET(request: NextRequest) {
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
  const proto = request.headers.get('x-forwarded-proto') || 'http'
  const publicBase = host ? `${proto}://${host}` : null

  try {
    const filePath = resolvePostmanPath()
    if (filePath) {
      const stats = fs.statSync(filePath)
      return Response.json({
        success: true,
        message: 'Postman collection download info',
        data: {
          available: true,
          fileName: FILENAME,
          updatedAt: stats.mtime.toISOString(),
          sizeBytes: stats.size,
          downloadUrl: publicBase
            ? `${publicBase}/api/docs/postman`
            : '/api/docs/postman',
          alternateDownloadUrls: publicBase
            ? [
                `${publicBase}/api/investor/docs/postman`,
                `${publicBase}/api/corporate/docs/postman`,
              ]
            : [],
          importHint:
            'Open Postman → Import → Link, paste downloadUrl, or download the JSON file and Import → File.',
        },
      })
    }

    const base = getInternalApiBaseUrl()
    const ac = new AbortController()
    const timer = setTimeout(() => ac.abort(), UPSTREAM_TIMEOUT_MS)
    try {
      const upstream = await fetch(`${base}/investor/docs/postman/info`, {
        cache: 'no-store',
        signal: ac.signal,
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

      if (publicBase && payload?.data) {
        payload.data.downloadUrl = `${publicBase}/api/docs/postman`
        payload.data.infoUrl = `${publicBase}/api/docs/postman/info`
        payload.data.alternateDownloadUrls = [
          `${publicBase}/api/investor/docs/postman`,
          `${publicBase}/api/corporate/docs/postman`,
        ]
      }

      return Response.json(payload, { status: 200 })
    } finally {
      clearTimeout(timer)
    }
  } catch (error) {
    const message =
      error instanceof Error ? error.message : 'Unable to load Postman collection info.'
    return Response.json(
      { success: false, message, data: [] },
      { status: 502 }
    )
  }
}
