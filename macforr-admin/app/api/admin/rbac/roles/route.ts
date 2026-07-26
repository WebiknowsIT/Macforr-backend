import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { ApiEnvelope, Role } from '@/types/rbac'

export async function GET() {
  return proxyAdminJson(
    () =>
      adminBackendRequest<ApiEnvelope<Role[]>>('/roles', {
        method: 'GET',
      }),
    'Unable to fetch roles.'
  )
}

export async function POST(request: Request) {
  return proxyAdminJson(async () => {
    const body = await request.json()
    return adminBackendRequest<ApiEnvelope<Role>>('/roles', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }, 'Unable to create role.')
}
