import { NextRequest } from 'next/server'

import {
  adminBackendRequest,
  getSearchParams,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  InsightMutationPayload,
  InsightMutationResponse,
  PaginatedInsightsResponse,
} from '@/types/insights'

const LIST_SEARCH_KEYS = ['search', 'status', 'companyId', 'page'] as const

export async function GET(request: NextRequest) {
  return proxyAdminJson(
    () =>
      adminBackendRequest<PaginatedInsightsResponse>(
        '/admin/insights',
        { method: 'GET' },
        getSearchParams(request, LIST_SEARCH_KEYS)
      ),
    'Unable to fetch insights.'
  )
}

export async function POST(request: Request) {
  return proxyAdminJson(async () => {
    const body = (await request.json()) as InsightMutationPayload
    return adminBackendRequest<InsightMutationResponse>('/admin/insights', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }, 'Unable to create insight.')
}
