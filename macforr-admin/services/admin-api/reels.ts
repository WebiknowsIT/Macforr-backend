import { requestJson } from '@/services/admin-api/client'
import type {
  PaginatedReelsResponse,
  ReelDetailsResponse,
  ReelMutationPayload,
  ReelMutationResponse,
} from '@/types/reels'

type ListReelsParams = {
  search?: string
  status?: string
  corporateId?: number
  sponsored?: boolean
  page?: number
}

function toQueryString(params: ListReelsParams) {
  const searchParams = new URLSearchParams()
  if (params.search !== undefined) searchParams.set('search', params.search)
  if (params.status !== undefined) searchParams.set('status', params.status)
  if (params.corporateId !== undefined) {
    searchParams.set('corporateId', String(params.corporateId))
  }
  if (params.sponsored !== undefined) {
    searchParams.set('sponsored', String(params.sponsored))
  }
  if (params.page !== undefined) searchParams.set('page', String(params.page))
  return searchParams.toString()
}

export function listReels(params: ListReelsParams = {}) {
  const query = toQueryString(params)
  return requestJson<PaginatedReelsResponse>(
    `/api/admin/reels${query ? `?${query}` : ''}`,
    { method: 'GET' }
  )
}

export function getReel(id: string) {
  return requestJson<ReelDetailsResponse>(`/api/admin/reels/${id}`, {
    method: 'GET',
  })
}

export function createReel(payload: ReelMutationPayload) {
  return requestJson<ReelMutationResponse>('/api/admin/reels', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateReel(id: string, payload: ReelMutationPayload) {
  return requestJson<ReelMutationResponse>(`/api/admin/reels/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function deleteReel(id: string) {
  return requestJson<ReelMutationResponse>(`/api/admin/reels/${id}`, {
    method: 'DELETE',
  })
}
