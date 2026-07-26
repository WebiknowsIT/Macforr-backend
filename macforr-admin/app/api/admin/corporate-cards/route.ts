import { NextRequest } from 'next/server'

import {
  adminBackendRequest,
  getSearchParams,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  CorporateCardMutationPayload,
  CorporateCardMutationResponse,
  PaginatedCorporateCardsResponse,
} from '@/types/corporate-cards'

const LIST_SEARCH_KEYS = ['search', 'status', 'page', 'limit'] as const

export async function GET(request: NextRequest) {
  return proxyAdminJson(
    () =>
      adminBackendRequest<PaginatedCorporateCardsResponse>(
        '/admin/corporate-cards',
        { method: 'GET' },
        getSearchParams(request, LIST_SEARCH_KEYS)
      ),
    'Unable to fetch corporate cards.'
  )
}

export async function POST(request: Request) {
  return proxyAdminJson(async () => {
    const body = (await request.json()) as CorporateCardMutationPayload
    return adminBackendRequest<CorporateCardMutationResponse>(
      '/admin/corporate-cards',
      {
        method: 'POST',
        body: JSON.stringify(body),
      }
    )
  }, 'Unable to create corporate card.')
}
