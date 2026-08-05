import { NextRequest } from 'next/server'

import {
  adminBackendRequest,
  getSearchParams,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { PaginatedReelsResponse, ReelMutationPayload, ReelMutationResponse } from '@/types/reels'

export async function GET(request: NextRequest) {
  return proxyAdminJson(
    () =>
      adminBackendRequest<PaginatedReelsResponse>(
        '/admin/reels',
        { method: 'GET' },
        getSearchParams(request, ['search', 'status', 'corporateId', 'sponsored', 'page'])
      ),
    'Unable to fetch reels.'
  )
}

export async function POST(request: Request) {
  return proxyAdminJson(async () => {
    const body = (await request.json()) as ReelMutationPayload
    return adminBackendRequest<ReelMutationResponse>('/admin/reels', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }, 'Unable to create reel.')
}
