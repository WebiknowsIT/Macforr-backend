import { NextRequest, NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type {
  CorporateCardMutationPayload,
  PaginatedCorporateCardsResponse,
  CorporateCardMutationResponse,
} from '@/types/corporate-cards'

function getSearchParams(request: NextRequest) {
  const params = new URLSearchParams()
  const search = request.nextUrl.searchParams.get('search')
  const status = request.nextUrl.searchParams.get('status')
  const page = request.nextUrl.searchParams.get('page')
  const limit = request.nextUrl.searchParams.get('limit')

  if (search !== null) params.set('search', search)
  if (status !== null) params.set('status', status)
  if (page !== null) params.set('page', page)
  if (limit !== null) params.set('limit', limit)

  return params
}

export async function GET(request: NextRequest) {
  try {
    const payload = await adminBackendRequest<PaginatedCorporateCardsResponse>(
      '/admin/corporate-cards',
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
          error instanceof Error ? error.message : 'Unable to fetch corporate cards.',
      },
      { status }
    )
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CorporateCardMutationPayload
    const payload = await adminBackendRequest<CorporateCardMutationResponse>(
      '/admin/corporate-cards',
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    )
    return NextResponse.json(payload)
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : 'Unable to create corporate card.',
      },
      { status }
    )
  }
}
