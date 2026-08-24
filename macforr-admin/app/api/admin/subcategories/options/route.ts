import {
  adminBackendRequest,
  getSearchParams,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { LookupMasterOptionsResponse } from '@/types/masters'
import { NextRequest } from 'next/server'

export async function GET(request: NextRequest) {
  return proxyAdminJson(
    () =>
      adminBackendRequest<LookupMasterOptionsResponse>(
        '/admin/subcategories/options',
        { method: 'GET' },
        getSearchParams(request, ['categoryId', 'industryId'])
      ),
    'Unable to fetch subcategory options.'
  )
}
