import { NextRequest, NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type { TransactionsListResponse } from '@/types/transactions'

function getSearchParams(request: NextRequest) {
  const params = new URLSearchParams()
  const search = request.nextUrl.searchParams.get('search')
  const status = request.nextUrl.searchParams.get('status')
  const type = request.nextUrl.searchParams.get('type')
  const page = request.nextUrl.searchParams.get('page')

  if (search !== null) params.set('search', search)
  if (status !== null) params.set('status', status)
  if (type !== null) params.set('type', type)
  if (page !== null) params.set('page', page)

  return params
}

export async function GET(request: NextRequest) {
  try {
    const payload = await adminBackendRequest<TransactionsListResponse>(
      '/admin/transactions',
      { method: 'GET' },
      getSearchParams(request)
    )

    return NextResponse.json(payload)
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error
            ? error.message
            : 'Unable to fetch transactions.',
      },
      { status }
    )
  }
}
