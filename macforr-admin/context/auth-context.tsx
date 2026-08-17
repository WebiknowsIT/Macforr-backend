'use client'

import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import { useEffect } from 'react'

import {
  ApiClientError,
  redirectToLoginOnTimeout,
} from '@/services/admin-api/client'
import { getCurrentAdminSession, loginUser, logoutUser } from '@/services/authService'
import type { AdminSessionUser } from '@/types/auth'

type LoginInput = {
  identifier: string
  password: string
}

type AuthContextValue = {
  user: AdminSessionUser | null
  token: string | null
  loading: boolean
  login: (payload: LoginInput) => Promise<void>
  logout: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({
  children,
  initialUser = null,
}: {
  children: React.ReactNode
  initialUser?: AdminSessionUser | null
}) {
  const [user, setUser] = useState<AdminSessionUser | null>(initialUser)
  const [loading, setLoading] = useState(true)

  const refreshProfile = useCallback(async () => {
    setLoading(true)
    try {
      const session = await getCurrentAdminSession()
      setUser(session.user)
    } catch (error) {
      setUser(null)
      if (
        error instanceof ApiClientError &&
        (error.status === 408 || error.status === 503)
      ) {
        void redirectToLoginOnTimeout()
      }
    } finally {
      setLoading(false)
    }
  }, [])

  const login = useCallback(async ({ identifier, password }: LoginInput) => {
    setLoading(true)
    try {
      const response = await loginUser({ identifier, password })
      setUser(response.user)
    } finally {
      setLoading(false)
    }
  }, [])

  const logout = useCallback(async () => {
    setLoading(true)
    try {
      await logoutUser()
      setUser(null)
    } finally {
      setLoading(false)
    }
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      // JWT is stored in secure httpOnly cookie by backend route handlers.
      token: null,
      loading,
      login,
      logout,
      refreshProfile,
    }),
    [login, logout, loading, refreshProfile, user]
  )

  useEffect(() => {
    void refreshProfile()
  }, [refreshProfile])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
