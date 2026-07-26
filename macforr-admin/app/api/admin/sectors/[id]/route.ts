import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  SectorDetailsResponse,
  SectorMutationPayload,
  SectorMutationResponse,
} from '@/types/masters'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(
    () =>
      adminBackendRequest<SectorDetailsResponse>(`/admin/sectors/${id}`, {
        method: 'GET',
      }),
    'Unable to fetch sector.'
  )
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(async () => {
    const body = (await request.json()) as SectorMutationPayload
    return adminBackendRequest<SectorMutationResponse>(`/admin/sectors/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  }, 'Unable to update sector.')
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(
    () =>
      adminBackendRequest<SectorMutationResponse>(`/admin/sectors/${id}`, {
        method: 'DELETE',
      }),
    'Unable to delete sector.'
  )
}
