import { requestJson } from '@/services/admin-api/client'
import type {
  PaginatedResponse,
  Sector,
  SectorDetailsResponse,
  SectorMutationPayload,
  SectorMutationResponse,
  SectorOptionsResponse,
} from '@/types/masters'

type ListSectorsParams = {
  search?: string
  status?: string
  page?: number
}

function toQueryString(params: ListSectorsParams) {
  const searchParams = new URLSearchParams()
  if (params.search !== undefined) searchParams.set('search', params.search)
  if (params.status !== undefined) searchParams.set('status', params.status)
  if (params.page !== undefined) searchParams.set('page', String(params.page))
  return searchParams.toString()
}

export function listSectors(params: ListSectorsParams = {}) {
  const query = toQueryString(params)
  return requestJson<PaginatedResponse<Sector>>(
    `/api/admin/sectors${query ? `?${query}` : ''}`,
    { method: 'GET' }
  )
}

export function listSectorOptions() {
  return requestJson<SectorOptionsResponse>('/api/admin/sectors/options', {
    method: 'GET',
  })
}

export function getSector(id: string) {
  return requestJson<SectorDetailsResponse>(`/api/admin/sectors/${id}`, {
    method: 'GET',
  })
}

export function createSector(payload: SectorMutationPayload) {
  return requestJson<SectorMutationResponse>('/api/admin/sectors', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateSector(id: string, payload: SectorMutationPayload) {
  return requestJson<SectorMutationResponse>(`/api/admin/sectors/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function deleteSector(id: string) {
  return requestJson<SectorMutationResponse>(`/api/admin/sectors/${id}`, {
    method: 'DELETE',
  })
}
