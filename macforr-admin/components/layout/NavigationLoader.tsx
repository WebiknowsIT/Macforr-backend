'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

import { PageLoader } from '@/components/ui/page-loader'

type NavigationLoaderProps = {
  children: React.ReactNode
}

function isInternalNavigationLink(anchor: HTMLAnchorElement, currentPath: string) {
  const href = anchor.getAttribute('href')

  if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) {
    return false
  }

  if (anchor.target === '_blank' || anchor.hasAttribute('download')) {
    return false
  }

  if (href.startsWith('http://') || href.startsWith('https://')) {
    try {
      const url = new URL(href)
      if (url.origin !== window.location.origin) {
        return false
      }
    } catch {
      return false
    }
  }

  const nextPath = href.split('?')[0]
  const normalizedCurrent = currentPath.endsWith('/') && currentPath.length > 1
    ? currentPath.slice(0, -1)
    : currentPath
  const normalizedNext = nextPath.endsWith('/') && nextPath.length > 1
    ? nextPath.slice(0, -1)
    : nextPath

  return normalizedNext !== normalizedCurrent
}

export default function NavigationLoader({ children }: NavigationLoaderProps) {
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const routeKey = `${pathname}?${searchParams.toString()}`
  const pendingNavigation = useRef(false)
  const [isNavigating, setIsNavigating] = useState(false)

  useEffect(() => {
    const handleDocumentClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0) {
        return
      }

      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return
      }

      const anchor = (event.target as HTMLElement | null)?.closest('a')

      if (!(anchor instanceof HTMLAnchorElement)) {
        return
      }

      if (!isInternalNavigationLink(anchor, pathname)) {
        return
      }

      pendingNavigation.current = true
      setIsNavigating(true)
    }

    document.addEventListener('click', handleDocumentClick, true)

    return () => {
      document.removeEventListener('click', handleDocumentClick, true)
    }
  }, [pathname])

  useEffect(() => {
    if (!pendingNavigation.current) {
      return
    }

    pendingNavigation.current = false
    setIsNavigating(false)
  }, [routeKey])

  if (isNavigating) {
    return (
      <div className="flex min-h-[calc(100vh-5rem)] w-full items-center justify-center">
        <PageLoader label="" />
      </div>
    )
  }

  return <>{children}</>
}
