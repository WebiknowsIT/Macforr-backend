import { NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type { ApiEnvelope, Role } from '@/types/rbac'

export async function GET() {
  try {
    const payload = await adminBackendRequest<ApiEnvelope<Role[]>>('/roles', {
      method: 'GET',
    })
    return NextResponse.json(payload)
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Unable to fetch roles.',
      },
      { status }
    )
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json()
    const payload = await adminBackendRequest<ApiEnvelope<Role>>('/roles', {
      method: 'POST',
      body: JSON.stringify(body),
    })
    return NextResponse.json(payload)
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message: error instanceof Error ? error.message : 'Unable to create role.',
      },
      { status }
    )
  }
}
