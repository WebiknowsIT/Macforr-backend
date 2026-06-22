import { NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type {
  UnlistedShareDetailsResponse,
  UnlistedShareMutationPayload,
  UnlistedShareMutationResponse,
} from '@/types/unlisted-shares'

type RouteContext = { params: Promise<{ id: string }> }

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params
  try {
    const payload = await adminBackendRequest<UnlistedShareDetailsResponse>(
      `/admin/unlisted-shares/${id}`,
      { method: 'GET' }
    )
    return NextResponse.json(payload)
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Unable to fetch unlisted share.',
      },
      { status }
    )
  }
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params
  try {
    const body = (await request.json()) as UnlistedShareMutationPayload
    const payload = await adminBackendRequest<UnlistedShareMutationResponse>(
      `/admin/unlisted-shares/${id}`,
      { method: 'PUT', body: JSON.stringify(body) }
    )
    return NextResponse.json(payload)
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Unable to update unlisted share.',
      },
      { status }
    )
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params
  try {
    const payload = await adminBackendRequest<UnlistedShareMutationResponse>(
      `/admin/unlisted-shares/${id}`,
      { method: 'DELETE' }
    )
    return NextResponse.json(payload)
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Unable to delete unlisted share.',
      },
      { status }
    )
  }
}

