import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

import { getServerApiBaseUrl } from '@/lib/api-config'
import { ACCESS_TOKEN_COOKIE } from '@/lib/auth'

export async function GET() {
  const cookieStore = await cookies()
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value
  if (!accessToken) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 })
  }

  const response = await fetch(`${getServerApiBaseUrl()}/admin/corporates/import/template`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  })

  if (!response.ok) {
    return NextResponse.json(
      { success: false, message: 'Unable to download the template.' },
      { status: response.status }
    )
  }

  return new NextResponse(await response.arrayBuffer(), {
    status: 200,
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': 'attachment; filename="corporate-import-template.xlsx"',
    },
  })
}
