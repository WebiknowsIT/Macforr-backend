import { cookies } from 'next/headers'
import { NextRequest, NextResponse } from 'next/server'

import { getServerApiBaseUrl } from '@/lib/api-config'
import { ACCESS_TOKEN_COOKIE } from '@/lib/auth'
import { adminBackendRequest, proxyAdminJson } from '@/lib/admin-backend'
import type { CorporateImportListResponse } from '@/types/corporate-import'

export async function GET() {
  return proxyAdminJson(
    () => adminBackendRequest<CorporateImportListResponse>('/admin/corporates/import', { method: 'GET' }),
    'Unable to fetch imports.'
  )
}

export async function POST(request: NextRequest) {
  try {
    const cookieStore = await cookies()
    const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value
    if (!accessToken) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 })
    }

    const formData = await request.formData()
    const response = await fetch(`${getServerApiBaseUrl()}/admin/corporates/import`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${accessToken}` },
      body: formData,
      cache: 'no-store',
      signal: AbortSignal.timeout(60000),
    })

    const payload = await response.json().catch(() => null)
    if (!response.ok || !payload) {
      return NextResponse.json(
        { success: false, message: payload?.message || 'Unable to start the import.' },
        { status: response.status || 500 }
      )
    }
    return NextResponse.json(payload, { status: response.status })
  } catch (error) {
    return NextResponse.json(
      { success: false, message: error instanceof Error ? error.message : 'Unable to start the import.' },
      { status: 500 }
    )
  }
}
