import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  InsightDetailsResponse,
  InsightMutationPayload,
  InsightMutationResponse,
} from '@/types/insights'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(
    () =>
      adminBackendRequest<InsightDetailsResponse>(`/admin/insights/${id}`, {
        method: 'GET',
      }),
    'Unable to fetch insight.'
  )
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(async () => {
    const body = (await request.json()) as InsightMutationPayload
    return adminBackendRequest<InsightMutationResponse>(`/admin/insights/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  }, 'Unable to update insight.')
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(
    () =>
      adminBackendRequest<InsightMutationResponse>(`/admin/insights/${id}`, {
        method: 'DELETE',
      }),
    'Unable to delete insight.'
  )
}
