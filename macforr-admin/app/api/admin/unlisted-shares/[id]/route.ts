import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  UnlistedShareDetailsResponse,
  UnlistedShareMutationPayload,
  UnlistedShareMutationResponse,
} from '@/types/unlisted-shares'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(
    () =>
      adminBackendRequest<UnlistedShareDetailsResponse>(
        `/admin/unlisted-shares/${id}`,
        { method: 'GET' }
      ),
    'Unable to fetch unlisted share.'
  )
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(async () => {
    const body = (await request.json()) as UnlistedShareMutationPayload
    return adminBackendRequest<UnlistedShareMutationResponse>(
      `/admin/unlisted-shares/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      }
    )
  }, 'Unable to update unlisted share.')
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(
    () =>
      adminBackendRequest<UnlistedShareMutationResponse>(
        `/admin/unlisted-shares/${id}`,
        { method: 'DELETE' }
      ),
    'Unable to delete unlisted share.'
  )
}
