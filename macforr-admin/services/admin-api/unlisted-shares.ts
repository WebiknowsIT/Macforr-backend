import { requestJson } from '@/services/admin-api/client'
import type {
  UnlistedShareDetailsResponse,
  UnlistedShareMutationPayload,
  UnlistedShareMutationResponse,
  PaginatedUnlistedSharesResponse,
} from '@/types/unlisted-shares'

type ListUnlistedSharesParams = {
  search?: string
  status?: string
  type?: string
  companyId?: number
  page?: number
}

function toQueryString(params: ListUnlistedSharesParams) {
  const searchParams = new URLSearchParams()
  if (params.search !== undefined) searchParams.set('search', params.search)
  if (params.status !== undefined) searchParams.set('status', params.status)
  if (params.type !== undefined) searchParams.set('type', params.type)
  if (params.companyId !== undefined) searchParams.set('companyId', String(params.companyId))
  if (params.page !== undefined) searchParams.set('page', String(params.page))
  return searchParams.toString()
}

export function listUnlistedShares(params: ListUnlistedSharesParams = {}) {
  const query = toQueryString(params)
  return requestJson<PaginatedUnlistedSharesResponse>(
    `/api/admin/unlisted-shares${query ? `?${query}` : ''}`,
    { method: 'GET' }
  )
}

export function getUnlistedShare(id: string) {
  return requestJson<UnlistedShareDetailsResponse>(`/api/admin/unlisted-shares/${id}`, { method: 'GET' })
}

export function createUnlistedShare(payload: UnlistedShareMutationPayload) {
  return requestJson<UnlistedShareMutationResponse>('/api/admin/unlisted-shares', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateUnlistedShare(id: string, payload: UnlistedShareMutationPayload) {
  return requestJson<UnlistedShareMutationResponse>(`/api/admin/unlisted-shares/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function deleteUnlistedShare(id: string) {
  return requestJson<UnlistedShareMutationResponse>(`/api/admin/unlisted-shares/${id}`, {
    method: 'DELETE',
  })
}

