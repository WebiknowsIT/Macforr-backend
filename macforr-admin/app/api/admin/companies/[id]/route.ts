import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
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

  return proxyAdminJson(
    () =>
      adminBackendRequest<CompanyDetailsResponse>(`/admin/companies/${id}`, {
        method: 'GET',
      }),
    'Unable to fetch company.'
  )
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(async () => {
    const body = (await request.json()) as CompanyMutationPayload
    return adminBackendRequest<CompanyMutationResponse>(`/admin/companies/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  }, 'Unable to update company.')
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(
    () =>
      adminBackendRequest<CompanyMutationResponse>(`/admin/companies/${id}`, {
        method: 'DELETE',
      }),
    'Unable to delete company.'
  )
}
