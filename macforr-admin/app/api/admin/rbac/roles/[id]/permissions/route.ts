import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { ApiEnvelope } from '@/types/rbac'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  return proxyAdminJson(async () => {
    const { id } = await context.params
    return adminBackendRequest<ApiEnvelope<string[]>>(
      `/roles/${id}/permissions`,
      {
        method: 'GET',
      }
    )
  }, 'Unable to fetch role permissions.')
}

export async function POST(request: Request, context: RouteContext) {
  return proxyAdminJson(async () => {
    const { id } = await context.params
    const body = await request.json()
    return adminBackendRequest<ApiEnvelope<string[]>>(
      `/roles/${id}/permissions`,
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    )
  }, 'Unable to save permissions.')
}
