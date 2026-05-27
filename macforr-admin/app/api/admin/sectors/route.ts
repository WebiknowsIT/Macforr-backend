import { NextRequest, NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type {
  PaginatedResponse,
  Sector,
  SectorMutationPayload,
  SectorMutationResponse,
} from '@/types/masters'

function getSearchParams(request: NextRequest) {
  const params = new URLSearchParams()
  const search = request.nextUrl.searchParams.get('search')
  const status = request.nextUrl.searchParams.get('status')
  const page = request.nextUrl.searchParams.get('page')

  if (search !== null) params.set('search', search)
  if (status !== null) params.set('status', status)
  if (page !== null) params.set('page', page)

  return params
}

export async function GET(request: NextRequest) {
  try {
    const payload = await adminBackendRequest<PaginatedResponse<Sector>>(
      '/admin/sectors',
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
          error instanceof Error ? error.message : 'Unable to fetch sectors.',
      },
      { status }
    )
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as SectorMutationPayload
    const payload = await adminBackendRequest<SectorMutationResponse>(
      '/admin/sectors',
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
          error instanceof Error ? error.message : 'Unable to create sector.',
      },
      { status }
    )
  }
}
