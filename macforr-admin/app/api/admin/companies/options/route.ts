import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { CompanyOptionsResponse } from '@/types/unlisted-shares'

export async function GET() {
  return proxyAdminJson(
    () =>
      adminBackendRequest<CompanyOptionsResponse>('/admin/companies/options', {
        method: 'GET',
      }),
    'Unable to fetch company options.'
  )
}
