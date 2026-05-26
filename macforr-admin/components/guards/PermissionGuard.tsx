'use client'

import { PageLoader } from '@/components/ui/page-loader'
import { usePermissions } from '@/lib/rbac/hooks'
import { UnauthorizedScreen } from '@/components/guards/UnauthorizedScreen'

type PermissionGuardProps = {
  permission?: string
  anyOf?: string[]
  allOf?: string[]
  fallback?: React.ReactNode
  hideWhenUnauthorized?: boolean
  children: React.ReactNode
}

export function PermissionGuard({
  permission,
  anyOf,
  allOf,
  fallback,
  hideWhenUnauthorized = false,
  children,
}: PermissionGuardProps) {
  const { loading, hasPermission, canAny, canAll } = usePermissions()

  if (loading) {
    return <PageLoader label="Checking permissions..." />
  }

  const isAllowed =
    (permission ? hasPermission(permission) : true) &&
    (anyOf ? canAny(anyOf) : true) &&
    (allOf ? canAll(allOf) : true)

  if (isAllowed) {
    return <>{children}</>
  }

  if (hideWhenUnauthorized) {
    return null
  }

  return fallback ?? <UnauthorizedScreen />
}
