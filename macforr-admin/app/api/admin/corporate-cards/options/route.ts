import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { CorporateCardOptionsResponse } from '@/types/corporate-cards'

export async function GET() {
  return proxyAdminJson(
    () =>
      adminBackendRequest<CorporateCardOptionsResponse>(
        '/admin/corporate-cards/options',
        { method: 'GET' }
      ),
    'Unable to fetch corporate card options.'
  )
}
