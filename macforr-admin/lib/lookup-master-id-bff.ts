import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  LookupMasterDetailsResponse,
  LookupMasterMutationPayload,
  LookupMasterMutationResponse,
} from '@/types/masters'

type RouteContext = {
  params: Promise<{ id: string }>
}

type ResourceConfig = {
  backendPath: string
  getError: string
  updateError: string
  deleteError: string
}

export function createLookupMasterIdHandlers(config: ResourceConfig) {
  return {
    GET: async (_request: Request, context: RouteContext) => {
      const { id } = await context.params
      return proxyAdminJson(
        () =>
          adminBackendRequest<LookupMasterDetailsResponse>(
            `${config.backendPath}/${id}`,
            { method: 'GET' }
          ),
        config.getError
      )
    },
    PUT: async (request: Request, context: RouteContext) => {
      const { id } = await context.params
      return proxyAdminJson(async () => {
        const body = (await request.json()) as LookupMasterMutationPayload
        return adminBackendRequest<LookupMasterMutationResponse>(
          `${config.backendPath}/${id}`,
          {
            method: 'PUT',
            body: JSON.stringify(body),
          }
        )
      }, config.updateError)
    },
    DELETE: async (_request: Request, context: RouteContext) => {
      const { id } = await context.params
      return proxyAdminJson(
        () =>
          adminBackendRequest<LookupMasterMutationResponse>(
            `${config.backendPath}/${id}`,
            { method: 'DELETE' }
          ),
        config.deleteError
      )
    },
  }
}
