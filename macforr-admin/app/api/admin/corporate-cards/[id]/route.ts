import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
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

  return proxyAdminJson(
    () =>
      adminBackendRequest<CorporateCardDetailsResponse>(
        `/admin/corporate-cards/${id}`,
        { method: 'GET' }
      ),
    'Unable to fetch corporate card.'
  )
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(async () => {
    const body = (await request.json()) as CorporateCardMutationPayload
    return adminBackendRequest<CorporateCardMutationResponse>(
      `/admin/corporate-cards/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      }
    )
  }, 'Unable to update corporate card.')
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(
    () =>
      adminBackendRequest<CorporateCardMutationResponse>(
        `/admin/corporate-cards/${id}`,
        { method: 'DELETE' }
      ),
    'Unable to delete corporate card.'
  )
}
