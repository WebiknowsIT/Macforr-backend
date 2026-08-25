'use client'

import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { ChevronsLeft, ChevronsRight, ChevronDown, ChevronRight } from 'lucide-react'
import { sidebarByRole } from '@/config/sidebarByRole'
import { useAuth } from '@/context/auth-context'
import { hasActiveChild, isRouteActive } from '@/lib/navigation'
import { useInAppNavigate } from '@/components/layout/NavigationLoader'
import { PageLoader } from '@/components/ui/page-loader'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import type { AdminSessionUser } from '@/types/auth'

type SidebarProps = {
  mobile?: boolean
  onNavigate?: () => void
  currentUser: AdminSessionUser | null
}

export default function Sidebar({
  mobile = false,
  onNavigate,
  currentUser,
}: SidebarProps) {
  const { user } = useAuth()
  const { navigate } = useInAppNavigate()
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(false)
  const [openMenu, setOpenMenu] = useState<string | null>(null)
  const showCollapsedState = !mobile
  const isCollapsed = showCollapsedState && collapsed
  const role = user?.role ?? currentUser?.role
  const menu = role ? sidebarByRole[role] : []

  return (
    <aside
      className={`overflow-x-visible overflow-y-auto ${
        mobile
          ? 'h-full w-full bg-transparent'
          : `sticky top-0 z-40 max-h-screen border-r border-slate-200/50 bg-white/75 shadow-[0_2px_12px_rgba(15,23,42,0.06)] backdrop-blur-xl transition-all ${isCollapsed ? 'w-24' : 'w-72'}`
      }`}
    >
      
      {/* Header */}
      <div
        className={`top-0 z-40 flex border-b border-slate-200/50 bg-white ${
          isCollapsed ? 'justify-center px-3 py-4' : 'items-center justify-between px-4 py-4'
        } ${mobile ? 'sticky rounded-t-2xl' : 'sticky'}`}
      >
        {!isCollapsed && <h1 className="text-base font-semibold text-slate-900">Admin Panel</h1>}
        {showCollapsedState && (
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            className="rounded-lg p-1.5 text-slate-600 transition hover:bg-slate-100"
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronsRight size={18} /> : <ChevronsLeft size={18} />}
          </button>
        )}
      </div>

      {/* Menu */}
      <nav className={`space-y-1 py-4 ${isCollapsed ? 'px-2' : 'px-3'}`}>
        {!role ? (
          <PageLoader compact className="min-h-[12rem] py-8" />
        ) : (
          menu.map((item) => {
            const childPaths =
              item.children
                ?.map((entry) => entry.path)
                .filter((path): path is string => typeof path === 'string') ?? []
            const isParentActive = item.children
              ? hasActiveChild(pathname, item.children)
              : false

            if (item.children) {
              const parentItem = (
                <button
                  type="button"
                  onClick={() =>
                    !isCollapsed && setOpenMenu(openMenu === item.label ? null : item.label)
                  }
                  className={`flex w-full rounded-xl transition ${
                    isParentActive
                      ? 'bg-blue-50/80 text-blue-700 font-medium'
                      : 'text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                  } ${isCollapsed ? 'justify-center px-2 py-3' : 'items-center px-3 py-2.5'}`}
                  aria-expanded={!isCollapsed && openMenu === item.label}
                  aria-label={
                    openMenu === item.label ? `Collapse ${item.label}` : `Expand ${item.label}`
                  }
                >
                  <item.icon
                    className={`size-5 flex-shrink-0 ${isCollapsed ? '' : 'mr-3'}`}
                  />
                  {!isCollapsed && <span className="text-sm">{item.label}</span>}
                  {!isCollapsed && (
                    <span className="ml-auto rounded-md p-1">
                      {openMenu === item.label ? (
                        <ChevronDown size={16} />
                      ) : (
                        <ChevronRight size={16} />
                      )}
                    </span>
                  )}
                </button>
              )

              return (
                <div key={item.id} className="relative">
                  {isCollapsed ? (
                    <Tooltip>
                      <TooltipTrigger asChild>{parentItem}</TooltipTrigger>
                      <TooltipContent
                        side="right"
                        sideOffset={12}
                        className="z-[200] rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-medium text-white shadow-[0_16px_40px_rgba(15,23,42,0.28)]"
                      >
                        {item.label}
                      </TooltipContent>
                    </Tooltip>
                  ) : (
                    parentItem
                  )}

                  {openMenu === item.label && !isCollapsed && (
                    <div className="ml-8 mt-1 space-y-1">
                      {item.children.map((child) => (
                        <button
                          key={child.id}
                          type="button"
                          onClick={() => {
                            if (child.path) {
                              navigate(child.path)
                            }
                            onNavigate?.()
                          }}
                          className={`flex w-full items-center rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                            child.path &&
                            isRouteActive(pathname, child.path, childPaths)
                              ? 'bg-slate-950 text-white shadow-sm'
                              : 'text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                          }`}
                        >
                          <child.icon className="mr-2 size-4 flex-shrink-0" />
                          {child.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )
            }

            const linkItem = (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.path) {
                    navigate(item.path)
                  }
                  onNavigate?.()
                }}
                className={`flex w-full rounded-xl transition ${
                  item.path && isRouteActive(pathname, item.path)
                    ? 'bg-slate-950 text-white font-medium shadow-sm'
                    : 'text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                } ${isCollapsed ? 'justify-center px-2 py-3' : 'items-center px-3 py-2.5'}`}
              >
                <item.icon
                  className={`size-5 flex-shrink-0 ${isCollapsed ? '' : 'mr-3'}`}
                />
                {!isCollapsed && <span className="text-sm">{item.label}</span>}
              </button>
            )

            return (
              <div key={item.id} className="relative">
                {isCollapsed ? (
                  <Tooltip>
                    <TooltipTrigger asChild>{linkItem}</TooltipTrigger>
                    <TooltipContent
                      side="right"
                      sideOffset={12}
                      className="z-[200] rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs font-medium text-white shadow-[0_16px_40px_rgba(15,23,42,0.28)]"
                    >
                      {item.label}
                    </TooltipContent>
                  </Tooltip>
                ) : (
                  linkItem
                )}
              </div>
            )
          })
        )}
      </nav>
    </aside>
  )
}
