import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  ReelDetailsResponse,
  ReelMutationPayload,
  ReelMutationResponse,
} from '@/types/reels'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params
  return proxyAdminJson(
    () =>
      adminBackendRequest<ReelDetailsResponse>(`/admin/reels/${id}`, {
        method: 'GET',
      }),
    'Unable to fetch reel.'
  )
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params
  return proxyAdminJson(async () => {
    const body = (await request.json()) as ReelMutationPayload
    return adminBackendRequest<ReelMutationResponse>(`/admin/reels/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  }, 'Unable to update reel.')
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params
  return proxyAdminJson(
    () =>
      adminBackendRequest<ReelMutationResponse>(`/admin/reels/${id}`, {
        method: 'DELETE',
      }),
    'Unable to delete reel.'
  )
}
