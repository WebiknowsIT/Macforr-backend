import { NextRequest } from 'next/server'

import {
  adminBackendRequest,
  getSearchParams,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  SystemUserMutationPayload,
  SystemUserMutationResponse,
  SystemUsersListResponse,
} from '@/types/system-users'

const LIST_SEARCH_KEYS = ['search', 'role', 'dateFrom', 'dateTo', 'page'] as const

export async function GET(request: NextRequest) {
  return proxyAdminJson(
    () =>
      adminBackendRequest<SystemUsersListResponse>(
        '/admin/system-users',
        { method: 'GET' },
        getSearchParams(request, LIST_SEARCH_KEYS)
      ),
    'Unable to fetch system users.'
  )
}

export async function POST(request: Request) {
  return proxyAdminJson(async () => {
    const body = (await request.json()) as SystemUserMutationPayload
    return adminBackendRequest<SystemUserMutationResponse>('/admin/system-users', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }, 'Unable to create user.')
}
