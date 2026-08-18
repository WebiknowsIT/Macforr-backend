import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  LoanDetailsResponse,
  LoanMutationPayload,
  LoanMutationResponse,
} from '@/types/loans'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(
    () =>
      adminBackendRequest<LoanDetailsResponse>(`/admin/loans/${id}`, {
        method: 'GET',
      }),
    'Unable to fetch loan product.'
  )
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(async () => {
    const body = (await request.json()) as LoanMutationPayload
    return adminBackendRequest<LoanMutationResponse>(`/admin/loans/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  }, 'Unable to update loan product.')
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(
    () =>
      adminBackendRequest<LoanMutationResponse>(`/admin/loans/${id}`, {
        method: 'DELETE',
      }),
    'Unable to delete loan product.'
  )
}
