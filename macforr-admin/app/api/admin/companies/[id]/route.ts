import { NextResponse } from 'next/server'

import { adminBackendRequest, AdminBackendError } from '@/lib/admin-backend'
import type {
  CompanyDetailsResponse,
  CompanyMutationPayload,
  CompanyMutationResponse,
} from '@/types/masters'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params

  try {
    const payload = await adminBackendRequest<CompanyDetailsResponse>(
      `/admin/companies/${id}`,
      { method: 'GET' }
    )
    return NextResponse.json(payload)
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : 'Unable to fetch company.',
      },
      { status }
    )
  }
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params

  try {
    const body = (await request.json()) as CompanyMutationPayload
    const payload = await adminBackendRequest<CompanyMutationResponse>(
      `/admin/companies/${id}`,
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
          error instanceof Error ? error.message : 'Unable to update company.',
      },
      { status }
    )
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params

  try {
    const payload = await adminBackendRequest<CompanyMutationResponse>(
      `/admin/companies/${id}`,
      { method: 'DELETE' }
    )
    return NextResponse.json(payload)
  } catch (error) {
    const status = error instanceof AdminBackendError ? error.status : 500
    return NextResponse.json(
      {
        success: false,
        message:
          error instanceof Error ? error.message : 'Unable to delete company.',
      },
      { status }
    )
  }
}
