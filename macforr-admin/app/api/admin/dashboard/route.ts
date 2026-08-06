import { NextRequest } from 'next/server'

import {
  adminBackendRequest,
  getSearchParams,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { DashboardResponse } from '@/types/dashboard'

const DASHBOARD_SEARCH_KEYS = [
  'period',
  'dateFrom',
  'dateTo',
  'from',
  'to',
  'year',
  'quarter',
] as const

export async function GET(request: NextRequest) {
  return proxyAdminJson(
    () =>
      adminBackendRequest<DashboardResponse>(
        '/admin/dashboard',
        { method: 'GET' },
        getSearchParams(request, DASHBOARD_SEARCH_KEYS)
      ),
    'Unable to fetch dashboard.'
  )
}
