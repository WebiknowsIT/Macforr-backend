import { NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type { ApiEnvelope, UserOverride } from '@/types/rbac'

type UserPermissionsPayload = string[] | UserOverride[]

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params
    const payload = await adminBackendRequest<ApiEnvelope<UserPermissionsPayload>>(
      `/users/${id}/permissions`,
      {
        method: 'GET',
      }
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
            : 'Unable to fetch user permissions.',
      },
      { status }
    )
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params
    const body = await request.json()
    const payload = await adminBackendRequest<ApiEnvelope<UserPermissionsPayload>>(
      `/users/${id}/permissions`,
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
          error instanceof Error
            ? error.message
            : 'Unable to save user overrides.',
      },
      { status }
    )
  }
}
