import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { ApplicationDetailsResponse } from '@/types/corporate-cards'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(
    () =>
      adminBackendRequest<ApplicationDetailsResponse>(
        `/admin/corporate-card-applications/${id}`,
        { method: 'GET' }
      ),
    'Unable to fetch corporate card application.'
  )
}
