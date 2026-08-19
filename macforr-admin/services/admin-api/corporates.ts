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

type CorporateDocumentUploadResponse = {
  success: boolean
  message: string
  data: {
    id: number
    source: string
    type: string
    label: string | null
    document_number: string | null
    file_url: string | null
    status: string
    editable: boolean
    created_at?: string
  }
}

export async function uploadCorporateDocument(
  id: string,
  file: File,
  options: { label?: string; documentNumber?: string; type?: string } = {}
) {
  const formData = new FormData()
  formData.append('file', file)
  formData.append('type', options.type || 'important')
  if (options.label) formData.append('label', options.label)
  if (options.documentNumber) {
    formData.append('documentNumber', options.documentNumber)
  }

  const response = await fetch(`/api/admin/corporates/${id}/documents`, {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(30000),
  })

  const payload = (await response.json().catch(() => null)) as
    | (CorporateDocumentUploadResponse & { message?: string })
    | null

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || 'Unable to upload document.')
  }

  return payload
}

export function deleteCorporateDocument(id: string, documentId: number | string) {
  return requestJson<{
    success: boolean
    message: string
    data: { id: number; deleted: boolean }
  }>(`/api/admin/corporates/${id}/documents/${documentId}`, {
    method: 'DELETE',
  })
}

export type ProfileLogoUploadResponse = {
  success: boolean
  message: string
  data: {
    url: string
    path?: string
    filename: string
    originalName: string
    mimeType: string
    size: number
    width: number
    height: number
    maxBytes: number
    maxWidth: number
    maxHeight: number
  }
}

export async function uploadCorporateLogo(file: File) {
  const formData = new FormData()
  formData.append('file', file)

  const response = await fetch('/api/admin/corporates/upload', {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(30000),
  })

  const payload = (await response.json().catch(() => null)) as
    | (ProfileLogoUploadResponse & { message?: string })
    | null

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || 'Unable to upload corporate logo.')
  }

  return payload
}
