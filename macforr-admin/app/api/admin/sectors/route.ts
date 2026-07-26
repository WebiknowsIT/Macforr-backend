import { NextRequest } from 'next/server'

import {
  adminBackendRequest,
  getSearchParams,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  PaginatedResponse,
  Sector,
  SectorMutationPayload,
  SectorMutationResponse,
} from '@/types/masters'

const LIST_SEARCH_KEYS = ['search', 'status', 'page'] as const

export async function GET(request: NextRequest) {
  return proxyAdminJson(
    () =>
      adminBackendRequest<PaginatedResponse<Sector>>(
        '/admin/sectors',
        { method: 'GET' },
        getSearchParams(request, LIST_SEARCH_KEYS)
      ),
    'Unable to fetch sectors.'
  )
}

export async function POST(request: Request) {
  return proxyAdminJson(async () => {
    const body = (await request.json()) as SectorMutationPayload
    return adminBackendRequest<SectorMutationResponse>('/admin/sectors', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }, 'Unable to create sector.')
}
