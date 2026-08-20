import { requestJson } from '@/services/admin-api/client'

export type AdminInvestor = {
  id: number
  first_name?: string | null
  middle_name?: string | null
  last_name?: string | null
  pan?: string | null
  risk_profile?: string | null
  kyc_status?: string | null
  status?: string | null
  investor_status?: string | null
  logo_url?: string | null
  user_id?: number | null
  name?: string | null
  email?: string | null
  phone?: string | null
  created_at?: string
  updated_at?: string
}

type PaginatedInvestors = {
  success: boolean
  message: string
  data: {
    items: AdminInvestor[]
    pagination: { page: number; limit: number; total: number }
  }
}

type InvestorDetailsResponse = {
  success: boolean
  message: string
  data: AdminInvestor
}

type InvestorMutationResponse = {
  success: boolean
  message: string
  data: AdminInvestor
}

export type InvestorUpdatePayload = {
  logoUrl?: string | null
  status?: 'active' | 'inactive' | 'blocked' | 'pending'
  riskProfile?: string | null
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
  }
}

export function listInvestors(params: { search?: string; page?: number; limit?: number } = {}) {
  const searchParams = new URLSearchParams()
  if (params.search) searchParams.set('search', params.search)
  if (params.page) searchParams.set('page', String(params.page))
  if (params.limit) searchParams.set('limit', String(params.limit))
  const query = searchParams.toString()

  return requestJson<PaginatedInvestors>(
    `/api/admin/investors${query ? `?${query}` : ''}`,
    { method: 'GET' }
  )
}

export function getInvestor(id: string) {
  return requestJson<InvestorDetailsResponse>(`/api/admin/investors/${id}`, {
    method: 'GET',
  })
}

export function updateInvestor(id: string, payload: InvestorUpdatePayload) {
  return requestJson<InvestorMutationResponse>(`/api/admin/investors/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export async function uploadInvestorLogo(file: File) {
  const formData = new FormData()
  formData.append('file', file)

  const response = await fetch('/api/admin/investors/upload', {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(30000),
  })

  const payload = (await response.json().catch(() => null)) as
    | (ProfileLogoUploadResponse & { message?: string })
    | null

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || 'Unable to upload investor logo.')
  }

  return payload
}
