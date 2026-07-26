import { NextRequest } from 'next/server'

import {
  adminBackendRequest,
  getSearchParams,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { PaginatedApplicationsResponse } from '@/types/corporate-cards'

const LIST_SEARCH_KEYS = ['search', 'status', 'cardId', 'page', 'limit'] as const

export async function GET(request: NextRequest) {
  return proxyAdminJson(
    () =>
      adminBackendRequest<PaginatedApplicationsResponse>(
        '/admin/corporate-card-applications',
        { method: 'GET' },
        getSearchParams(request, LIST_SEARCH_KEYS)
      ),
    'Unable to fetch corporate card applications.'
  )
}
