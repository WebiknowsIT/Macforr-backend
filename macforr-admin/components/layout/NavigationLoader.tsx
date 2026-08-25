'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'

import { PageLoader } from '@/components/ui/page-loader'
import { MIN_PAGE_LOAD_MS } from '@/hooks/use-minimum-loading'

type NavigationLoaderProps = {
  children: React.ReactNode
}

type NavigationLoaderContextValue = {
  startNavigation: () => void
  navigate: (href: string) => void
}

const NavigationLoaderContext = createContext<NavigationLoaderContextValue>({
  startNavigation: () => {},
  navigate: () => {},
})

export function useStartNavigation() {
  return useContext(NavigationLoaderContext).startNavigation
}

export function useInAppNavigate() {
  return useContext(NavigationLoaderContext)
}

export default function NavigationLoader({ children }: NavigationLoaderProps) {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const routeKey = `${pathname}?${searchParams.toString()}`
  const lastRouteKey = useRef(routeKey)
  const pendingNavigation = useRef(false)
  const startedAt = useRef(0)
  const [isNavigating, setIsNavigating] = useState(false)

  const beginNavigation = useCallback(() => {
    pendingNavigation.current = true
    startedAt.current = Date.now()
    setIsNavigating(true)
  }, [])

  const startNavigation = useCallback(() => {
    beginNavigation()
  }, [beginNavigation])

  const navigate = useCallback(
    (href: string) => {
      const currentPath = `${pathname}${searchParams.toString() ? `?${searchParams.toString()}` : ''}`
      if (href === currentPath || href === pathname) {
        return
      }

      beginNavigation()
      router.push(href)
    },
    [beginNavigation, pathname, router, searchParams]
  )

  const contextValue = useMemo(
    () => ({ startNavigation, navigate }),
    [navigate, startNavigation]
  )

  useEffect(() => {
    const routeChanged = lastRouteKey.current !== routeKey
    lastRouteKey.current = routeKey

    if (routeChanged && !pendingNavigation.current) {
      pendingNavigation.current = true
      startedAt.current = Date.now()
      setIsNavigating(true)
    }

    if (!pendingNavigation.current) {
      return
    }

    const elapsed = startedAt.current ? Date.now() - startedAt.current : 0
    const remaining = Math.max(0, MIN_PAGE_LOAD_MS - elapsed)

    const timeout = window.setTimeout(() => {
      pendingNavigation.current = false
      startedAt.current = 0
      setIsNavigating(false)
    }, remaining)

    return () => window.clearTimeout(timeout)
  }, [routeKey])

  return (
    <NavigationLoaderContext.Provider value={contextValue}>
      {children}
      {isNavigating ? <PageLoader /> : null}
    </NavigationLoaderContext.Provider>
  )
}
