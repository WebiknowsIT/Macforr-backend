import { NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type { ApiEnvelope, Role } from '@/types/rbac'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params
    const body = await request.json()
    const payload = await adminBackendRequest<ApiEnvelope<Role>>(`/roles/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
    return NextResponse.json(payload)
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Unable to update role.',
      },
      { status }
    )
  }
}
