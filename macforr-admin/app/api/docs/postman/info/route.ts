import fs from 'fs'
import path from 'path'

import { NextRequest, NextResponse } from 'next/server'

const FILENAME = 'Macforr-Backend.postman_collection.json'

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

export async function GET(request: NextRequest) {
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host')
  const proto = request.headers.get('x-forwarded-proto') || 'http'

  if (!isLocalHost(host)) {
    return NextResponse.redirect(
      `${proto}://${host}/api/investor/docs/postman/info`,
      302
    )
  }

  const filePath = resolvePostmanPath()
  const publicBase = host ? `${proto}://${host}` : 'http://localhost:5000'
  const downloadUrl = `${publicBase.replace(':3000', ':5000')}/api/investor/docs/postman`

  if (!filePath) {
    return Response.json({
      success: true,
      message: 'Postman collection download info',
      data: {
        available: false,
        fileName: FILENAME,
        downloadUrl,
        importHint:
          'Postman → Import → Link → paste downloadUrl (must return .json collection file).',
      },
    })
  }

  const stats = fs.statSync(filePath)
  return Response.json({
    success: true,
    message: 'Postman collection download info',
    data: {
      available: true,
      fileName: FILENAME,
      contentType: 'application/json',
      format: 'postman_collection_v2.1',
      updatedAt: stats.mtime.toISOString(),
      sizeBytes: stats.size,
      downloadUrl,
      importHint:
        'Postman → Import → Link → paste downloadUrl. Browser open saves Macforr-Backend.postman_collection.json.',
    },
  })
}
