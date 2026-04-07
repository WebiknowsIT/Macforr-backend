import { NextRequest, NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type {
  SystemUserDetailsResponse,
  SystemUserMutationPayload,
  SystemUserMutationResponse,
} from '@/types/system-users'

type RouteContext = {
  params: Promise<{
    id: string
  }>
}

export async function GET(_request: NextRequest, context: RouteContext) {
  try {
    const { id } = await context.params
    const payload = await adminBackendRequest<SystemUserDetailsResponse>(
      `/admin/system-users/${id}`,
      { method: 'GET' }
    )

    return NextResponse.json(payload)
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : 'Unable to load user details.',
      },
      { status }
    )
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params
    const body = (await request.json()) as SystemUserMutationPayload
    const payload = await adminBackendRequest<SystemUserMutationResponse>(
      `/admin/system-users/${id}`,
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
          error instanceof Error ? error.message : 'Unable to update user.',
      },
      { status }
    )
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params
    const payload = await adminBackendRequest<SystemUserMutationResponse>(
      `/admin/system-users/${id}`,
      {
        method: 'DELETE',
      }
    )

    return NextResponse.json(payload)
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : 'Unable to delete user.',
      },
      { status }
    )
  }
}
