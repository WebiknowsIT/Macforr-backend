'use client'

import { useAuth } from '@/context/auth-context'
import { hasRole, isAdminRole } from '@/lib/rbac/roles'
import type { AdminRole } from '@/types/auth'

export function useRole() {
  const { user } = useAuth()
  const role = user?.role ?? null

  return {
    role,
    hasRole: (allowedRoles: AdminRole[]) => hasRole(role, allowedRoles),
    isAdminRole: isAdminRole(role),
  }
}
