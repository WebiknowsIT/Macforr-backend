'use client'

import { usePermissionContext } from '@/context/permission-context'

export function usePermissions() {
  return usePermissionContext()
}

export function useCan(permission: string) {
  const { hasPermission, loading } = usePermissionContext()
  return { can: hasPermission(permission), loading }
}
