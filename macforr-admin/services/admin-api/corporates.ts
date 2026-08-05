import { requestJson } from '@/services/admin-api/client'
import type {
  AdminCorporate,
  CorporateDetailsResponse,
  CorporateMutationResponse,
  CorporateUpdatePayload,
  PaginatedResponse,
} from '@/types/masters'

type ListCorporatesParams = {
  search?: string
  page?: number
  limit?: number
}

function toQueryString(params: ListCorporatesParams) {
  const searchParams = new URLSearchParams()
  if (params.search !== undefined) searchParams.set('search', params.search)
  if (params.page !== undefined) searchParams.set('page', String(params.page))
  if (params.limit !== undefined) searchParams.set('limit', String(params.limit))
  return searchParams.toString()
}

export function listCorporates(params: ListCorporatesParams = {}) {
  const query = toQueryString(params)
  return requestJson<PaginatedResponse<AdminCorporate>>(
    `/api/admin/corporates${query ? `?${query}` : ''}`,
    { method: 'GET' }
  )
}

export function listCorporateOptions() {
  return requestJson<{
    success: boolean
    message: string
    data: Array<{
      id: number
      name: string
      logoUrl: string | null
      description: string | null
      headOffice: string | null
      address: string | null
      subCategoryName: string | null
      email: string | null
      phone: string | null
    }>
  }>('/api/admin/corporates/options', { method: 'GET' })
}

export function getCorporate(id: string) {
  return requestJson<CorporateDetailsResponse>(`/api/admin/corporates/${id}`, {
    method: 'GET',
  })
}

export function updateCorporate(id: string, payload: CorporateUpdatePayload) {
  return requestJson<CorporateMutationResponse>(`/api/admin/corporates/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}
