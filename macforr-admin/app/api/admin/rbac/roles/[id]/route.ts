import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { ApiEnvelope, Role } from '@/types/rbac'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function PUT(request: Request, context: RouteContext) {
  return proxyAdminJson(async () => {
    const { id } = await context.params
    const body = await request.json()
    return adminBackendRequest<ApiEnvelope<Role>>(`/roles/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  }, 'Unable to update role.')
}
