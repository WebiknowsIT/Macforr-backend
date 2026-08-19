import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params
  return proxyAdminJson(
    () =>
      adminBackendRequest(`/admin/investors/${id}`, {
        method: 'GET',
      }),
    'Unable to fetch investor.'
  )
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params
  return proxyAdminJson(async () => {
    const body = await request.json()
    return adminBackendRequest(`/admin/investors/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    })
  }, 'Unable to update investor.')
}
