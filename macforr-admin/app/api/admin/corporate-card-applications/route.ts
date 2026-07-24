import { NextRequest, NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type { PaginatedApplicationsResponse } from '@/types/corporate-cards'

function getSearchParams(request: NextRequest) {
  const params = new URLSearchParams()
  const search = request.nextUrl.searchParams.get('search')
  const status = request.nextUrl.searchParams.get('status')
  const cardId = request.nextUrl.searchParams.get('cardId')
  const page = request.nextUrl.searchParams.get('page')
  const limit = request.nextUrl.searchParams.get('limit')

  if (search !== null) params.set('search', search)
  if (status !== null) params.set('status', status)
  if (cardId !== null) params.set('cardId', cardId)
  if (page !== null) params.set('page', page)
  if (limit !== null) params.set('limit', limit)

  return params
}

export async function GET(request: NextRequest) {
  try {
    const payload = await adminBackendRequest<PaginatedApplicationsResponse>(
      '/admin/corporate-card-applications',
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
            : 'Unable to fetch corporate card applications.',
      },
      { status }
    )
  }
}
