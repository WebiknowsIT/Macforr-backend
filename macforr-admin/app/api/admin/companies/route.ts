import { NextRequest } from 'next/server'

import {
  adminBackendRequest,
  getSearchParams,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  Company,
  CompanyMutationPayload,
  CompanyMutationResponse,
  PaginatedResponse,
} from '@/types/masters'

const LIST_SEARCH_KEYS = ['search', 'status', 'sectorId', 'page'] as const

export async function GET(request: NextRequest) {
  return proxyAdminJson(
    () =>
      adminBackendRequest<PaginatedResponse<Company>>(
        '/admin/companies',
        { method: 'GET' },
        getSearchParams(request, LIST_SEARCH_KEYS)
      ),
    'Unable to fetch companies.'
  )
}

export async function POST(request: Request) {
  return proxyAdminJson(async () => {
    const body = (await request.json()) as CompanyMutationPayload
    return adminBackendRequest<CompanyMutationResponse>('/admin/companies', {
      method: 'POST',
      body: JSON.stringify(body),
    })
  }, 'Unable to create company.')
}
