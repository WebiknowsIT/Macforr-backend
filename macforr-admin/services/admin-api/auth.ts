import { requestJson } from '@/services/admin-api/client'
import type {
  AdminAuthResponse,
  AdminLoginResponse,
  AdminSessionResponse,
} from '@/types/auth'

export function loginAdmin(credentials: {
  identifier: string
  password: string
}) {
  return requestJson<AdminLoginResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  })
}

export function refreshAdminSession() {
  return requestJson<AdminAuthResponse>('/api/auth/refresh', {
    method: 'POST',
  })
}

export function logoutAdmin() {
  return requestJson<AdminAuthResponse>('/api/auth/logout', {
    method: 'POST',
  })
}

export function getAdminSession() {
  return requestJson<AdminSessionResponse>('/api/auth/session', {
    method: 'GET',
  })
}
