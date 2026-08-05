import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  CorporateDetailsResponse,
  CorporateMutationResponse,
  CorporateUpdatePayload,
} from '@/types/masters'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params
  return proxyAdminJson(
    () =>
      adminBackendRequest<CorporateDetailsResponse>(`/admin/corporates/${id}`, {
        method: 'GET',
      }),
    'Unable to fetch corporate.'
  )
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params
  return proxyAdminJson(async () => {
    const body = (await request.json()) as CorporateUpdatePayload
    return adminBackendRequest<CorporateMutationResponse>(`/admin/corporates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  }, 'Unable to update corporate.')
}
