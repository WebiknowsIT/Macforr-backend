import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { SectorOptionsResponse } from '@/types/masters'

export async function GET() {
  return proxyAdminJson(
    () =>
      adminBackendRequest<SectorOptionsResponse>('/admin/sectors/options', {
        method: 'GET',
      }),
    'Unable to fetch sector options.'
  )
}
