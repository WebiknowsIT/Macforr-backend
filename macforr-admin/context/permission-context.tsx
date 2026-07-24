'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

import { getUserPermissions } from '@/lib/api/rbac'

type PermissionContextValue = {
  permissions: string[]
  loading: boolean
  refreshPermissions: () => Promise<void>
  hasPermission: (permission: string) => boolean
  canAny: (permissions: string[]) => boolean
  canAll: (permissions: string[]) => boolean
}

const PermissionContext = createContext<PermissionContextValue | null>(null)

type PermissionProviderProps = {
  userId?: string | null
  children: React.ReactNode
}

export function PermissionProvider({ userId, children }: PermissionProviderProps) {
  const [permissions, setPermissions] = useState<string[]>([])
  const [loading, setLoading] = useState(Boolean(userId))

  const refreshPermissions = useCallback(async () => {
    if (!userId) {
      setPermissions([])
      setLoading(false)
      return
    }

    setLoading(true)
    try {
      const response = await getUserPermissions(userId)
      const data = response.data
      const keys = Array.isArray(data)
        ? data.map((item) =>
            typeof item === 'string' ? item : item.permission
          )
        : []
      setPermissions(keys.filter(Boolean))
    } catch {
      setPermissions([])
    } finally {
      setLoading(false)
    }
  }, [userId])

  useEffect(() => {
    void refreshPermissions()
  }, [refreshPermissions])

  const value = useMemo<PermissionContextValue>(() => {
    const set = new Set(permissions)

    return {
      permissions,
      loading,
      refreshPermissions,
      hasPermission(permission) {
        return set.has(permission)
      },
      canAny(required) {
        return required.some((permission) => set.has(permission))
      },
      canAll(required) {
        return required.every((permission) => set.has(permission))
      },
    }
  }, [permissions, loading, refreshPermissions])

  return <PermissionContext.Provider value={value}>{children}</PermissionContext.Provider>
}

export function usePermissionContext() {
  const context = useContext(PermissionContext)
  if (!context) {
    throw new Error('usePermissionContext must be used inside PermissionProvider')
  }
  return context
}
