import { NextRequest } from 'next/server'

import {
  adminBackendRequest,
  getSearchParams,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  PaginatedUnlistedSharesResponse,
  UnlistedShareMutationPayload,
  UnlistedShareMutationResponse,
} from '@/types/unlisted-shares'

const LIST_SEARCH_KEYS = ['search', 'status', 'type', 'companyId', 'page'] as const

export async function GET(request: NextRequest) {
  return proxyAdminJson(
    () =>
      adminBackendRequest<PaginatedUnlistedSharesResponse>(
        '/admin/unlisted-shares',
        { method: 'GET' },
        getSearchParams(request, LIST_SEARCH_KEYS)
      ),
    'Unable to fetch unlisted shares.'
  )
}

export async function POST(request: Request) {
  return proxyAdminJson(async () => {
    const body = (await request.json()) as UnlistedShareMutationPayload
    return adminBackendRequest<UnlistedShareMutationResponse>(
      '/admin/unlisted-shares',
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    )
  }, 'Unable to create unlisted share.')
}
