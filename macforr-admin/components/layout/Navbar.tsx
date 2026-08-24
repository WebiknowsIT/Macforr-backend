'use client'

import { useEffect, useRef, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { ChevronDown, LogOut, Menu, UserCircle2 } from 'lucide-react'
import toast from 'react-hot-toast'

import { getRouteTitle } from '@/lib/navigation'
import { logoutAdmin } from '@/services/admin-api/auth'
import type { AdminSessionUser } from '@/types/auth'

type NavbarProps = {
  onMenuClick?: () => void
  currentUser: AdminSessionUser | null
}

export default function Navbar({ onMenuClick, currentUser }: NavbarProps) {
  const router = useRouter()
  const pathname = usePathname()
  const dropdownRef = useRef<HTMLDivElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [isLoggingOut, setIsLoggingOut] = useState(false)

  const title = getRouteTitle(pathname)

  useEffect(() => {
    document.title = title ? `${title} | Macforr Admin` : 'Macforr Admin'
  }, [title])

  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (!dropdownRef.current?.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }

    document.addEventListener('mousedown', handlePointerDown)
    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [])

  const logout = async () => {
    setIsLoggingOut(true)

    try {
      const response = await logoutAdmin()
      toast.success(response.message || 'Logged out successfully')
    } catch (logoutError) {
      const message =
        logoutError instanceof Error
          ? logoutError.message
          : 'Unable to log out right now.'

      toast.error(message)
    } finally {
      router.replace('/login')
      router.refresh()
      setIsLoggingOut(false)
    }
  }

  return (
    <header className="sticky top-0 z-50 border-b border-slate-200/50 bg-white/75 shadow-[0_2px_12px_rgba(15,23,42,0.08)] backdrop-blur-xl">
      <div className="flex items-center justify-between gap-3 px-4 py-2 sm:px-5 lg:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onMenuClick}
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-700 transition hover:bg-slate-50 md:hidden"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <h3 className="truncate text-base font-semibold tracking-tight text-slate-700 sm:text-lg lg:text-xl">
            {title}
          </h3>
        </div>

        <div ref={dropdownRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            className="inline-flex items-center gap-2 rounded-xl px-1 py-2 text-slate-700 transition hover:bg-slate-50 sm:gap-3"
          >
            <div className="flex size-9 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
              <UserCircle2 className="size-4.5" />
            </div>
            <div className="hidden text-left sm:block">
              <p className="text-sm font-medium text-slate-900">
                {currentUser?.name || 'Admin User'}
              </p>
              <p className="text-xs capitalize text-slate-500">
                {currentUser?.role || 'Profile'}
              </p>
            </div>
            <ChevronDown
              className={`size-4 text-slate-500 transition ${
                menuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {menuOpen && (
            <div className="absolute right-0 mt-3 w-52 rounded-2xl border border-slate-200/70 bg-white/95 p-2 shadow-[0_20px_45px_rgba(15,23,42,0.14)] backdrop-blur-md">
              <button
                type="button"
                onClick={logout}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm font-medium text-rose-600 transition hover:bg-rose-50"
                disabled={isLoggingOut}
              >
                <LogOut className="size-4" />
                {isLoggingOut ? 'Logging out...' : 'Logout'}
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
