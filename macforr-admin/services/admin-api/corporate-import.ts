import { ApiClientError, requestJson } from '@/services/admin-api/client'
import type { CorporateImportListResponse, CorporateImportResponse } from '@/types/corporate-import'

export function listCorporateImports() {
  return requestJson<CorporateImportListResponse>('/api/admin/corporates/import', { method: 'GET' })
}

export function getCorporateImport(id: string) {
  return requestJson<CorporateImportResponse>(`/api/admin/corporates/import/${id}`, { method: 'GET' })
}

export async function startCorporateImport(file: File) {
  const formData = new FormData()
  formData.append('file', file)

  const response = await fetch('/api/admin/corporates/import', {
    method: 'POST',
    body: formData,
    credentials: 'include',
  })
  const payload = (await response.json().catch(() => null)) as CorporateImportResponse | null

  if (!response.ok || !payload) {
    throw new ApiClientError(
      (payload as { message?: string } | null)?.message || 'Unable to start the import.',
      response.status
    )
  }
  return payload
}
