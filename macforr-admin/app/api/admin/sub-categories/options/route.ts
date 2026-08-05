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
        '/admin/sub-categories/options',
        { method: 'GET' },
        getSearchParams(request, ['industryId'])
      ),
    'Unable to fetch sub category options.'
  )
}
