import { adminBackendRequest, proxyAdminJson } from '@/lib/admin-backend'

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const query = searchParams.toString()

  return proxyAdminJson(
    () =>
      adminBackendRequest(`/admin/investors${query ? `?${query}` : ''}`, {
        method: 'GET',
      }),
    'Unable to fetch investors.'
  )
}
