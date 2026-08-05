import { NextRequest } from 'next/server'

import {
  adminBackendRequest,
  getSearchParams,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { AdminCorporate, PaginatedResponse } from '@/types/masters'

export async function GET(request: NextRequest) {
  return proxyAdminJson(
    () =>
      adminBackendRequest<PaginatedResponse<AdminCorporate>>(
        '/admin/corporates',
        { method: 'GET' },
        getSearchParams(request, ['search', 'page', 'limit'])
      ),
    'Unable to fetch corporates.'
  )
}
