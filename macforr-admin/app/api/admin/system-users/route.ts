import { NextRequest, NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type {
  SystemUserMutationPayload,
  SystemUserMutationResponse,
  SystemUsersListResponse,
} from '@/types/system-users'

function getSearchParams(request: NextRequest) {
  const params = new URLSearchParams()
  const search = request.nextUrl.searchParams.get('search')
  const role = request.nextUrl.searchParams.get('role')
  const dateFrom = request.nextUrl.searchParams.get('dateFrom')
  const dateTo = request.nextUrl.searchParams.get('dateTo')
  const page = request.nextUrl.searchParams.get('page')

  if (search !== null) params.set('search', search)
  if (role !== null) params.set('role', role)
  if (dateFrom !== null) params.set('dateFrom', dateFrom)
  if (dateTo !== null) params.set('dateTo', dateTo)
  if (page !== null) params.set('page', page)

  return params
}

export async function GET(request: NextRequest) {
  try {
    const payload = await adminBackendRequest<SystemUsersListResponse>(
      '/admin/system-users',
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
            : 'Unable to fetch system users.',
      },
      { status }
    )
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as SystemUserMutationPayload
    const payload = await adminBackendRequest<SystemUserMutationResponse>(
      '/admin/system-users',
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
          error instanceof Error ? error.message : 'Unable to create user.',
      },
      { status }
    )
  }
}
