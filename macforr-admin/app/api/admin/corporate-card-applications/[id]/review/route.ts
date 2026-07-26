import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  ApplicationDetailsResponse,
  ReviewApplicationPayload,
} from '@/types/corporate-cards'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(async () => {
    const body = (await request.json()) as ReviewApplicationPayload
    return adminBackendRequest<ApplicationDetailsResponse>(
      `/admin/corporate-card-applications/${id}/review`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      }
    )
  }, 'Unable to review corporate card application.')
}
