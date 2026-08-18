import { NextRequest } from 'next/server'

import {
  adminBackendRequest,
  getSearchParams,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  LoanMutationPayload,
  LoanMutationResponse,
  PaginatedLoansResponse,
} from '@/types/loans'

const LIST_SEARCH_KEYS = ['search', 'status', 'category', 'page', 'limit'] as const

export async function GET(request: NextRequest) {
  return proxyAdminJson(
    () =>
      adminBackendRequest<PaginatedLoansResponse>(
        '/admin/loans',
        { method: 'GET' },
        getSearchParams(request, LIST_SEARCH_KEYS)
      ),
    'Unable to fetch loan products.'
  )
}

export async function POST(request: Request) {
  return proxyAdminJson(async () => {
    const body = (await request.json()) as LoanMutationPayload
    return adminBackendRequest<LoanMutationResponse>('/admin/loans', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }, 'Unable to create loan product.')
}
