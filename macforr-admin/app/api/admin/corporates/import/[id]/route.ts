import { adminBackendRequest, proxyAdminJson } from '@/lib/admin-backend'
import type { CorporateImportResponse } from '@/types/corporate-import'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params
  return proxyAdminJson(
    () =>
      adminBackendRequest<CorporateImportResponse>(`/admin/corporates/import/${encodeURIComponent(id)}`, {
        method: 'GET',
      }),
    'Unable to fetch the import.'
  )
}
