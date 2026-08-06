import { requestJson } from '@/services/admin-api/client'
import type { DashboardQuery, DashboardResponse } from '@/types/dashboard'

function toQueryString(params: DashboardQuery) {
  const searchParams = new URLSearchParams()
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      searchParams.set(key, String(value))
    }
  })
  return searchParams.toString()
}

export function getAdminDashboard(params: DashboardQuery = {}) {
  const query = toQueryString(params)
  return requestJson<DashboardResponse>(
    `/api/admin/dashboard${query ? `?${query}` : ''}`,
    { method: 'GET' }
  )
}
