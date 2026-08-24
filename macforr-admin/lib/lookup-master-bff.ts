import { NextRequest } from 'next/server'

import {
  adminBackendRequest,
  getSearchParams,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  LookupMaster,
  LookupMasterMutationPayload,
  LookupMasterMutationResponse,
  PaginatedResponse,
} from '@/types/masters'

const LIST_SEARCH_KEYS = ['search', 'status', 'page', 'industryId', 'categoryId'] as const

type ResourceConfig = {
  backendPath: string
  listError: string
  createError: string
}

export function createLookupMasterListHandlers(config: ResourceConfig) {
  return {
    GET: async (request: NextRequest) =>
      proxyAdminJson(
        () =>
          adminBackendRequest<PaginatedResponse<LookupMaster>>(
            config.backendPath,
            { method: 'GET' },
            getSearchParams(request, LIST_SEARCH_KEYS)
          ),
        config.listError
      ),
    POST: async (request: Request) =>
      proxyAdminJson(async () => {
        const body = (await request.json()) as LookupMasterMutationPayload
        return adminBackendRequest<LookupMasterMutationResponse>(config.backendPath, {
          method: 'POST',
          body: JSON.stringify(body),
        })
      }, config.createError),
  }
}
