import { requestJson } from '@/services/admin-api/client'
import type {
  LookupMaster,
  LookupMasterDetailsResponse,
  LookupMasterMutationPayload,
  LookupMasterMutationResponse,
  LookupMasterOptionsResponse,
  PaginatedResponse,
} from '@/types/masters'

export type LookupMasterResource =
  | 'industries'
  | 'sub-categories'
  | 'business-types'
  | 'coverages'

type ListParams = {
  search?: string
  status?: string
  page?: number
  industryId?: number | string
}

function toQueryString(params: ListParams) {
  const searchParams = new URLSearchParams()
  if (params.search !== undefined) searchParams.set('search', params.search)
  if (params.status !== undefined) searchParams.set('status', params.status)
  if (params.page !== undefined) searchParams.set('page', String(params.page))
  if (params.industryId !== undefined) {
    searchParams.set('industryId', String(params.industryId))
  }
  return searchParams.toString()
}

export function listLookupMasters(
  resource: LookupMasterResource,
  params: ListParams = {}
) {
  const query = toQueryString(params)
  return requestJson<PaginatedResponse<LookupMaster>>(
    `/api/admin/${resource}${query ? `?${query}` : ''}`,
    { method: 'GET' }
  )
}

export function listLookupMasterOptions(
  resource: LookupMasterResource,
  params: Pick<ListParams, 'industryId'> = {}
) {
  const query = toQueryString(params)
  return requestJson<LookupMasterOptionsResponse>(
    `/api/admin/${resource}/options${query ? `?${query}` : ''}`,
    { method: 'GET' }
  )
}

export function getLookupMaster(resource: LookupMasterResource, id: string) {
  return requestJson<LookupMasterDetailsResponse>(`/api/admin/${resource}/${id}`, {
    method: 'GET',
  })
}

export function createLookupMaster(
  resource: LookupMasterResource,
  payload: LookupMasterMutationPayload
) {
  return requestJson<LookupMasterMutationResponse>(`/api/admin/${resource}`, {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateLookupMaster(
  resource: LookupMasterResource,
  id: string,
  payload: LookupMasterMutationPayload
) {
  return requestJson<LookupMasterMutationResponse>(`/api/admin/${resource}/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function deleteLookupMaster(resource: LookupMasterResource, id: string) {
  return requestJson<LookupMasterMutationResponse>(`/api/admin/${resource}/${id}`, {
    method: 'DELETE',
  })
}
