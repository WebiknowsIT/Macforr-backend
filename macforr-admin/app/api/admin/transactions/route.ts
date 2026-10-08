import { NextRequest } from 'next/server'

import {
  adminBackendRequest,
  getSearchParams,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { TransactionsListResponse } from '@/types/transactions'

const LIST_SEARCH_KEYS = ['search', 'status', 'type', 'page', 'limit'] as const

export async function GET(request: NextRequest) {
  return proxyAdminJson(
    () =>
      adminBackendRequest<TransactionsListResponse>(
        '/admin/transactions',
        { method: 'GET' },
        getSearchParams(request, LIST_SEARCH_KEYS)
      ),
    'Unable to fetch transactions.'
  )
}
