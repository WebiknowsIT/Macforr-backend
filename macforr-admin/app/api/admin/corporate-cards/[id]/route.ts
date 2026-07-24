import { NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type {
  CorporateCardDetailsResponse,
  CorporateCardMutationPayload,
  CorporateCardMutationResponse,
} from '@/types/corporate-cards'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params

  try {
    const payload = await adminBackendRequest<CorporateCardDetailsResponse>(
      `/admin/corporate-cards/${id}`,
      { method: 'GET' }
    )
    return NextResponse.json(payload)
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : 'Unable to fetch corporate card.',
      },
      { status }
    )
  }
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params

  try {
    const body = (await request.json()) as CorporateCardMutationPayload
    const payload = await adminBackendRequest<CorporateCardMutationResponse>(
      `/admin/corporate-cards/${id}`,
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
          error instanceof Error ? error.message : 'Unable to update corporate card.',
      },
      { status }
    )
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params

  try {
    const payload = await adminBackendRequest<CorporateCardMutationResponse>(
      `/admin/corporate-cards/${id}`,
      { method: 'DELETE' }
    )
    return NextResponse.json(payload)
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : 'Unable to delete corporate card.',
      },
      { status }
    )
  }
}
