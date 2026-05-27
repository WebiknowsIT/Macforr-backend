import { NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type { TransactionDetailsResponse } from '@/types/transactions'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params

  try {
    const payload = await adminBackendRequest<TransactionDetailsResponse>(
      `/admin/transactions/${id}`,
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
            : 'Unable to fetch transaction.',
      },
      { status }
    )
  }
}
