import { NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type { CorporateCardOptionsResponse } from '@/types/corporate-cards'

export async function GET() {
  try {
    const payload = await adminBackendRequest<CorporateCardOptionsResponse>(
      '/admin/corporate-cards/options',
      { method: 'GET' }
    )
    return NextResponse.json(payload)
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : 'Unable to fetch corporate card options.',
      },
      { status }
    )
  }
}
