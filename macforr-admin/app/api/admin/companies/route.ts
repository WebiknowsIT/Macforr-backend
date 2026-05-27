import { NextRequest, NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type {
  Company,
  CompanyMutationPayload,
  CompanyMutationResponse,
  PaginatedResponse,
} from '@/types/masters'

function getSearchParams(request: NextRequest) {
  const params = new URLSearchParams()
  const search = request.nextUrl.searchParams.get('search')
  const status = request.nextUrl.searchParams.get('status')
  const sectorId = request.nextUrl.searchParams.get('sectorId')
  const page = request.nextUrl.searchParams.get('page')

  if (search !== null) params.set('search', search)
  if (status !== null) params.set('status', status)
  if (sectorId !== null) params.set('sectorId', sectorId)
  if (page !== null) params.set('page', page)

  return params
}

export async function GET(request: NextRequest) {
  try {
    const payload = await adminBackendRequest<PaginatedResponse<Company>>(
      '/admin/companies',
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
          error instanceof Error ? error.message : 'Unable to fetch companies.',
      },
      { status }
    )
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as CompanyMutationPayload
    const payload = await adminBackendRequest<CompanyMutationResponse>(
      '/admin/companies',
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
          error instanceof Error ? error.message : 'Unable to create company.',
      },
      { status }
    )
  }
}
