import { requestJson } from '@/services/admin-api/client'
import type {
  AdminLoan,
  LoanApplicationDetailsResponse,
  LoanDetailsResponse,
  LoanMutationPayload,
  LoanMutationResponse,
  PaginatedLoanApplicationsResponse,
  PaginatedLoansResponse,
  UpdateLoanApplicationStatusPayload,
} from '@/types/loans'

type ListLoansParams = {
  search?: string
  status?: string
  category?: string
  page?: number
  limit?: number
}

type ListApplicationsParams = {
  search?: string
  status?: string
  loanId?: string | number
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

export function listLoans(params: ListLoansParams = {}) {
  const query = toQueryString(params)
  return requestJson<PaginatedLoansResponse>(
    `/api/admin/loans${query ? `?${query}` : ''}`,
    { method: 'GET' }
  )
}

export function getLoan(id: string | number) {
  return requestJson<LoanDetailsResponse>(`/api/admin/loans/${id}`, {
    method: 'GET',
  })
}

export function createLoan(payload: LoanMutationPayload) {
  return requestJson<LoanMutationResponse>('/api/admin/loans', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateLoan(id: string | number, payload: LoanMutationPayload) {
  return requestJson<LoanMutationResponse>(`/api/admin/loans/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function deleteLoan(id: string | number) {
  return requestJson<LoanMutationResponse>(`/api/admin/loans/${id}`, {
    method: 'DELETE',
  })
}

export function listLoanApplications(params: ListApplicationsParams = {}) {
  const query = toQueryString(params)
  return requestJson<PaginatedLoanApplicationsResponse>(
    `/api/admin/loan-applications${query ? `?${query}` : ''}`,
    { method: 'GET' }
  )
}

export function getLoanApplication(id: string | number) {
  return requestJson<LoanApplicationDetailsResponse>(
    `/api/admin/loan-applications/${id}`,
    { method: 'GET' }
  )
}

export function updateLoanApplicationStatus(
  id: string | number,
  payload: UpdateLoanApplicationStatusPayload
) {
  return requestJson<LoanApplicationDetailsResponse>(
    `/api/admin/loan-applications/${id}/status`,
    {
      method: 'PUT',
      body: JSON.stringify(payload),
    }
  )
}

export type LoanLogoUploadResponse = {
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

export async function uploadLoanLogo(file: File) {
  const formData = new FormData()
  formData.append('file', file)

  const response = await fetch('/api/admin/loans/upload', {
    method: 'POST',
    body: formData,
    signal: AbortSignal.timeout(30000),
  })

  const payload = (await response.json().catch(() => null)) as
    | (LoanLogoUploadResponse & { message?: string })
    | null

  if (!response.ok || !payload?.success) {
    throw new Error(payload?.message || 'Unable to upload loan logo.')
  }

  return payload
}

export type { AdminLoan }
