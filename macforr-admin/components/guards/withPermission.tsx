'use client'

import { PermissionGuard } from '@/components/guards/PermissionGuard'

export function withPermission<P extends object>(
  Component: React.ComponentType<P>,
  permission: string
) {
  return function WithPermission(props: P) {
    return (
      <PermissionGuard permission={permission}>
        <Component {...props} />
      </PermissionGuard>
    )
  }
}
