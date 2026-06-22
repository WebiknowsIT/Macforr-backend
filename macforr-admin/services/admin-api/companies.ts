import { requestJson } from '@/services/admin-api/client'
import type { CompanyOptionsResponse } from '@/types/unlisted-shares'
import type {
  Company,
  CompanyDetailsResponse,
  CompanyMutationPayload,
  CompanyMutationResponse,
  PaginatedResponse,
} from '@/types/masters'

type ListCompaniesParams = {
  search?: string
  status?: string
  sectorId?: number
  page?: number
}

function toQueryString(params: ListCompaniesParams) {
  const searchParams = new URLSearchParams()
  if (params.search !== undefined) searchParams.set('search', params.search)
  if (params.status !== undefined) searchParams.set('status', params.status)
  if (params.sectorId !== undefined) searchParams.set('sectorId', String(params.sectorId))
  if (params.page !== undefined) searchParams.set('page', String(params.page))
  return searchParams.toString()
}

export function listCompanyOptions() {
  return requestJson<CompanyOptionsResponse>('/api/admin/companies/options', {
    method: 'GET',
  })
}

export function listCompanies(params: ListCompaniesParams = {}) {
  const query = toQueryString(params)
  return requestJson<PaginatedResponse<Company>>(
    `/api/admin/companies${query ? `?${query}` : ''}`,
    { method: 'GET' }
  )
}

export function getCompany(id: string) {
  return requestJson<CompanyDetailsResponse>(`/api/admin/companies/${id}`, {
    method: 'GET',
  })
}

export function createCompany(payload: CompanyMutationPayload) {
  return requestJson<CompanyMutationResponse>('/api/admin/companies', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateCompany(id: string, payload: CompanyMutationPayload) {
  return requestJson<CompanyMutationResponse>(`/api/admin/companies/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function deleteCompany(id: string) {
  return requestJson<CompanyMutationResponse>(`/api/admin/companies/${id}`, {
    method: 'DELETE',
  })
}
