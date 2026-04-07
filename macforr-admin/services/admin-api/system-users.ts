import { requestJson } from '@/services/admin-api/client'
import type {
  SystemUserDetailsResponse,
  SystemUserMutationPayload,
  SystemUserMutationResponse,
  SystemUsersListResponse,
} from '@/types/system-users'

type ListSystemUsersParams = {
  search?: string
  role?: string
  dateFrom?: string
  dateTo?: string
  page?: number
}

function toQueryString(params: ListSystemUsersParams) {
  const searchParams = new URLSearchParams()

  if (params.search !== undefined) searchParams.set('search', params.search)
  if (params.role !== undefined) searchParams.set('role', params.role)
  if (params.dateFrom !== undefined) searchParams.set('dateFrom', params.dateFrom)
  if (params.dateTo !== undefined) searchParams.set('dateTo', params.dateTo)
  if (params.page !== undefined) searchParams.set('page', String(params.page))

  return searchParams.toString()
}

export function listSystemUsers(params: ListSystemUsersParams) {
  const query = toQueryString(params)
  return requestJson<SystemUsersListResponse>(
    `/api/admin/system-users${query ? `?${query}` : ''}`,
    {
      method: 'GET',
    }
  )
}

export function getSystemUser(id: string) {
  return requestJson<SystemUserDetailsResponse>(`/api/admin/system-users/${id}`, {
    method: 'GET',
  })
}

export function createSystemUser(payload: SystemUserMutationPayload) {
  return requestJson<SystemUserMutationResponse>('/api/admin/system-users', {
    method: 'POST',
    body: JSON.stringify(payload),
  })
}

export function updateSystemUser(
  id: string,
  payload: SystemUserMutationPayload
) {
  return requestJson<SystemUserMutationResponse>(`/api/admin/system-users/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  })
}

export function deleteSystemUser(id: string) {
  return requestJson<SystemUserMutationResponse>(`/api/admin/system-users/${id}`, {
    method: 'DELETE',
  })
}
