'use client'

import { useRouter } from 'next/navigation'
import { useEffect } from 'react'

import { UnauthorizedScreen } from '@/components/guards/UnauthorizedScreen'
import { useAuth } from '@/context/auth-context'
import { hasRole } from '@/lib/rbac/roles'
import type { AdminRole } from '@/types/auth'

export function RoleGuard({
  allowedRoles,
  children,
  redirectTo,
}: {
  allowedRoles: AdminRole[]
  children: React.ReactNode
  redirectTo?: string
}) {
  const router = useRouter()
  const { user, loading } = useAuth()

  const allowed = hasRole(user?.role, allowedRoles)

  useEffect(() => {
    if (!loading && !allowed && redirectTo) {
      router.replace(redirectTo)
    }
  }, [allowed, loading, redirectTo, router])

  if (loading) return null
  if (!allowed) return redirectTo ? null : <UnauthorizedScreen />
  return <>{children}</>
}
