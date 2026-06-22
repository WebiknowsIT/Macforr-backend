import { requestJson } from '@/services/admin-api/client'
import type {
  InsightDetailsResponse,
  InsightMutationPayload,
  InsightMutationResponse,
  PaginatedInsightsResponse,
} from '@/types/insights'

type ListInsightsParams = {
  search?: string
  status?: string
  companyId?: number
  page?: number
}

function toQueryString(params: ListInsightsParams) {
  const searchParams = new URLSearchParams()
  if (params.search !== undefined) searchParams.set('search', params.search)
  if (params.status !== undefined) searchParams.set('status', params.status)
  if (params.companyId !== undefined) searchParams.set('companyId', String(params.companyId))
  if (params.page !== undefined) searchParams.set('page', String(params.page))
  return searchParams.toString()
}

export function listInsights(params: ListInsightsParams = {}) {
  const query = toQueryString(params)
  return requestJson<PaginatedInsightsResponse>(
    `/api/admin/insights${query ? `?${query}` : ''}`,
    { method: 'GET' }
  )
}

export function getInsight(id: string) {
  return requestJson<InsightDetailsResponse>(`/api/admin/insights/${id}`, {
    method: 'GET',
  })
}

export function createInsight(payload: InsightMutationPayload) {
  return requestJson<InsightMutationResponse>('/api/admin/insights', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateInsight(id: string, payload: InsightMutationPayload) {
  return requestJson<InsightMutationResponse>(`/api/admin/insights/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function deleteInsight(id: string) {
  return requestJson<InsightMutationResponse>(`/api/admin/insights/${id}`, {
    method: 'DELETE',
  })
}
