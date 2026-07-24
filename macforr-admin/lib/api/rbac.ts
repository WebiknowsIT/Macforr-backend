'use client'

import { apiRequest } from '@/lib/api/http-client'
import type { ApiEnvelope, Permission, Role, UserOverride } from '@/types/rbac'

type PermissionAssignmentBody = {
  permissions: string[]
}

type UserOverrideBody = {
  overrides: UserOverride[]
}

export function listRoles() {
  return apiRequest<ApiEnvelope<Role[]>>('/api/admin/rbac/roles', {
    method: 'GET',
  })
}

export function createRole(name: string) {
  return apiRequest<ApiEnvelope<Role>>('/api/admin/rbac/roles', {
    method: 'POST',
    body: JSON.stringify({ name: name.trim() }),
  })
}

export function updateRole(id: string, name: string) {
  return apiRequest<ApiEnvelope<Role>>(`/api/admin/rbac/roles/${id}`, {
    method: 'PUT',
    body: JSON.stringify({ name: name.trim() }),
  })
}

export function listPermissions() {
  return apiRequest<ApiEnvelope<Permission[]>>('/api/admin/rbac/permissions', {
    method: 'GET',
  })
}

export function createPermission(payload: {
  name: string
  description?: string
  key?: string
}) {
  return apiRequest<ApiEnvelope<Permission>>('/api/admin/rbac/permissions', {
    method: 'POST',
    body: JSON.stringify({
      ...payload,
      name: payload.name.trim(),
      description: payload.description?.trim() || undefined,
      key: payload.key?.trim() || undefined,
    }),
  })
}

export function getRolePermissions(roleId: string) {
  return apiRequest<ApiEnvelope<string[]>>(
    `/api/admin/rbac/roles/${roleId}/permissions`,
    {
      method: 'GET',
    }
  )
}

export function saveRolePermissions(roleId: string, permissions: string[]) {
  const body: PermissionAssignmentBody = { permissions }

  return apiRequest<ApiEnvelope<string[]>>(
    `/api/admin/rbac/roles/${roleId}/permissions`,
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  )
}

export function getUserPermissions(userId: string) {
  return apiRequest<ApiEnvelope<string[] | UserOverride[]>>(
    `/api/admin/rbac/users/${userId}/permissions`,
    {
      method: 'GET',
    }
  )
}

export function saveUserOverrides(userId: string, overrides: UserOverride[]) {
  const body: UserOverrideBody = { overrides }
  return apiRequest<ApiEnvelope<UserOverride[]>>(
    `/api/admin/rbac/users/${userId}/permissions`,
    {
      method: 'POST',
      body: JSON.stringify(body),
    }
  )
}
