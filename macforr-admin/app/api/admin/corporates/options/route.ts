import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { CorporateOptionsResponse } from '@/types/reels'

export async function GET() {
  return proxyAdminJson(
    () =>
      adminBackendRequest<CorporateOptionsResponse>('/admin/corporates/options', {
        method: 'GET',
      }),
    'Unable to fetch corporate options.'
  )
}
