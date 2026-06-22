import { NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type {
  SectorDetailsResponse,
  SectorMutationPayload,
  SectorMutationResponse,
} from '@/types/masters'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params

  try {
    const payload = await adminBackendRequest<SectorDetailsResponse>(
      `/admin/sectors/${id}`,
      { method: 'GET' }
    )
    return NextResponse.json(payload)
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : 'Unable to fetch sector.',
      },
      { status }
    )
  }
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params

  try {
    const body = (await request.json()) as SectorMutationPayload
    const payload = await adminBackendRequest<SectorMutationResponse>(
      `/admin/sectors/${id}`,
      {
        method: 'PUT',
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
          error instanceof Error ? error.message : 'Unable to update sector.',
      },
      { status }
    )
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params

  try {
    const payload = await adminBackendRequest<SectorMutationResponse>(
      `/admin/sectors/${id}`,
      { method: 'DELETE' }
    )
    return NextResponse.json(payload)
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : 'Unable to delete sector.',
      },
      { status }
    )
  }
}
