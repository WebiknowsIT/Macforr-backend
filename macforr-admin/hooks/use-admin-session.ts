'use client'

import { useEffect, useState } from 'react'

import { getAdminSession } from '@/services/admin-api/auth'
import type { AdminSessionUser } from '@/types/auth'

type SessionState = {
  user: AdminSessionUser | null
  isLoading: boolean
}

export function useAdminSession() {
  const [state, setState] = useState<SessionState>({
    user: null,
    isLoading: true,
  })

  useEffect(() => {
    let active = true

    getAdminSession()
      .then((response) => {
        if (!active) {
          return
        }

        setState({
          user: response.user,
          isLoading: false,
        })
      })
      .catch(() => {
        if (!active) {
          return
        }

        setState({
          user: null,
          isLoading: false,
        })
      })

    return () => {
      active = false
    }
  }, [])

  return state
}
