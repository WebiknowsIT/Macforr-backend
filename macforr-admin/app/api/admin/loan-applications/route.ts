import { NextRequest } from 'next/server'

import {
  adminBackendRequest,
  getSearchParams,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { PaginatedLoanApplicationsResponse } from '@/types/loans'

const LIST_SEARCH_KEYS = ['search', 'status', 'loanId', 'page', 'limit'] as const

export async function GET(request: NextRequest) {
  return proxyAdminJson(
    () =>
      adminBackendRequest<PaginatedLoanApplicationsResponse>(
        '/admin/loan-applications',
        { method: 'GET' },
        getSearchParams(request, LIST_SEARCH_KEYS)
      ),
    'Unable to fetch loan applications.'
  )
}
