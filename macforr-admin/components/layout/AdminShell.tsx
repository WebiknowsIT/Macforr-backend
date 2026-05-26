'use client'

import { Suspense, useState } from 'react'

import { PageLoader } from '@/components/ui/page-loader'

import Navbar from '@/components/layout/Navbar'
import NavigationLoader from '@/components/layout/NavigationLoader'
import Sidebar from '@/components/layout/Sidebar'
import { Sheet, SheetContent } from '@/components/ui/sheet'
import type { AdminSessionUser } from '@/types/auth'

type AdminShellProps = {
  children: React.ReactNode
  currentUser: AdminSessionUser | null
}

export default function AdminShell({
  children,
  currentUser,
}: AdminShellProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  return (
    <div className="flex min-h-screen bg-slate-50">
      <div className="hidden md:block">
        <Sidebar currentUser={currentUser} />
      </div>

      <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
        <SheetContent
          side="left"
          className="w-[88vw] max-w-[320px] border-r border-slate-200/70 bg-white/95 p-0 sm:max-w-[340px]"
        >
          <Sidebar
            mobile
            currentUser={currentUser}
            onNavigate={() => setMobileMenuOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <div className="min-w-0 flex-1">
        <Navbar
          currentUser={currentUser}
          onMenuClick={() => setMobileMenuOpen(true)}
        />
        <main className="p-4 sm:p-6 lg:p-8">
          <Suspense
            fallback={
              <div className="flex min-h-[calc(100vh-5rem)] w-full items-center justify-center">
                <PageLoader label="" />
              </div>
            }
          >
            <NavigationLoader>{children}</NavigationLoader>
          </Suspense>
        </main>
      </div>
    </div>
  )
}
