'use client'

import { useEffect, useRef, useState } from 'react'

export const MIN_PAGE_LOAD_MS = 550

export function useMinimumLoading(isLoading: boolean, minMs = MIN_PAGE_LOAD_MS) {
  const [isVisible, setIsVisible] = useState(isLoading)
  const startedAtRef = useRef(isLoading ? Date.now() : 0)

  useEffect(() => {
    if (isLoading) {
      startedAtRef.current = Date.now()
      setIsVisible(true)
      return
    }

    const elapsed = startedAtRef.current ? Date.now() - startedAtRef.current : minMs
    const remaining = Math.max(0, minMs - elapsed)
    const timeout = window.setTimeout(() => {
      setIsVisible(false)
    }, remaining)

    return () => window.clearTimeout(timeout)
  }, [isLoading, minMs])

  return isVisible
}
