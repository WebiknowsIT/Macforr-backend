import type { AdminRole } from '@/types/auth'

export const ADMIN_ROLES: AdminRole[] = ['superadmin', 'admin', 'support_manager']

export function hasRole(
  userRole: AdminRole | null | undefined,
  allowedRoles: AdminRole[]
) {
  if (!userRole) return false
  return allowedRoles.includes(userRole)
}

export function isAdminRole(userRole: AdminRole | null | undefined) {
  return hasRole(userRole, ADMIN_ROLES)
}
