import { NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type { ApplicationDetailsResponse, ReviewApplicationPayload } from '@/types/corporate-cards'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params

  try {
    const body = (await request.json()) as ReviewApplicationPayload
    const payload = await adminBackendRequest<ApplicationDetailsResponse>(
      `/admin/corporate-card-applications/${id}/review`,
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
          error instanceof Error
            ? error.message
            : 'Unable to review corporate card application.',
      },
      { status }
    )
  }
}
