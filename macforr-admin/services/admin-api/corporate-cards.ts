import { requestJson } from '@/services/admin-api/client'
import type {
  ApplicationDetailsResponse,
  CorporateCardDetailsResponse,
  CorporateCardMutationPayload,
  CorporateCardMutationResponse,
  CorporateCardOptionsResponse,
  PaginatedApplicationsResponse,
  PaginatedCorporateCardsResponse,
  ReviewApplicationPayload,
} from '@/types/corporate-cards'

type ListCardsParams = {
  search?: string
  status?: string
  page?: number
  limit?: number
}

type ListApplicationsParams = {
  search?: string
  status?: string
  cardId?: string
  page?: number
  limit?: number
}

function toQueryString(params: Record<string, string | number | undefined>) {
  const searchParams = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== '') {
      searchParams.set(key, String(value))
    }
  })
  return searchParams.toString()
}

export function listCorporateCards(params: ListCardsParams = {}) {
  const query = toQueryString(params)
  return requestJson<PaginatedCorporateCardsResponse>(
    `/api/admin/corporate-cards${query ? `?${query}` : ''}`,
    { method: 'GET' }
  )
}

export function listCorporateCardOptions() {
  return requestJson<CorporateCardOptionsResponse>('/api/admin/corporate-cards/options', {
    method: 'GET',
  })
}

export function getCorporateCard(id: string) {
  return requestJson<CorporateCardDetailsResponse>(`/api/admin/corporate-cards/${id}`, {
    method: 'GET',
  })
}

export function createCorporateCard(payload: CorporateCardMutationPayload) {
  return requestJson<CorporateCardMutationResponse>('/api/admin/corporate-cards', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateCorporateCard(id: string, payload: CorporateCardMutationPayload) {
  return requestJson<CorporateCardMutationResponse>(`/api/admin/corporate-cards/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function deleteCorporateCard(id: string) {
  return requestJson<CorporateCardMutationResponse>(`/api/admin/corporate-cards/${id}`, {
    method: 'DELETE',
  })
}

export type CorporateCardUploadResponse = {
  success: boolean
  message: string
  data: {
    url: string
    path: string
    filename: string
    originalName: string
    mimeType: string
    size: number
  }
}

export async function uploadCorporateCardImage(file: File) {
  const formData = new FormData()
  formData.append('file', file)

  const response = await fetch('/api/admin/corporate-cards/upload', {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(30000),
  })

  const payload = (await response.json().catch(() => null)) as
    | (CorporateCardUploadResponse & { message?: string })
    | null

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || 'Unable to upload image.')
  }

  return payload
}

export function listCorporateCardApplications(params: ListApplicationsParams = {}) {
  const query = toQueryString(params)
  return requestJson<PaginatedApplicationsResponse>(
    `/api/admin/corporate-card-applications${query ? `?${query}` : ''}`,
    { method: 'GET' }
  )
}

export function getCorporateCardApplication(id: string) {
  return requestJson<ApplicationDetailsResponse>(`/api/admin/corporate-card-applications/${id}`, {
    method: 'GET',
  })
}

export function reviewCorporateCardApplication(id: string, payload: ReviewApplicationPayload) {
  return requestJson<ApplicationDetailsResponse>(
    `/api/admin/corporate-card-applications/${id}/review`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    }
  )
}
