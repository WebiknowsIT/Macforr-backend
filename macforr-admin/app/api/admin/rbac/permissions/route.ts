import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { ApiEnvelope, Permission } from '@/types/rbac'

export async function GET() {
  return proxyAdminJson(
    () =>
      adminBackendRequest<ApiEnvelope<Permission[]>>('/permissions', {
        method: 'GET',
      }),
    'Unable to fetch permissions.'
  )
}

export async function POST(request: Request) {
  return proxyAdminJson(async () => {
    const body = await request.json()
    return adminBackendRequest<ApiEnvelope<Permission>>('/permissions', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }, 'Unable to create permission.')
}
