import { NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type { ApplicationDetailsResponse } from '@/types/corporate-cards'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params

  try {
    const payload = await adminBackendRequest<ApplicationDetailsResponse>(
      `/admin/corporate-card-applications/${id}`,
      { method: 'GET' }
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
            : 'Unable to fetch corporate card application.',
      },
      { status }
    )
  }
}
