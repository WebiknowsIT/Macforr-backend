import {
  Banknote,
  BarChart3,
  Building2,
  ClipboardList,
  FileCheck,
  Gift,
  Headphones,
  LayoutDashboard,
  Megaphone,
  type LucideIcon,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react'

import type { AdminRole } from '@/types/auth'

export type AdminNavItem = {
  id: string
  path?: string
  label: string
  icon: LucideIcon
  roles: AdminRole[]
  children?: AdminNavItem[]
}

export const adminNavigation: AdminNavItem[] = [
  {
    id: 'dashboard',
    path: '/dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    roles: ['superadmin', 'admin', 'support_manager'],
  },
  {
    id: 'user',
    path: '/user',
    label: 'User',
    icon: Users,
    roles: ['superadmin', 'admin'],
  },
  {
    id: 'corporates',
    path: '/corporates',
    label: 'Corporates',
    icon: Building2,
    roles: ['superadmin', 'admin'],
  },
  {
    id: 'investors',
    path: '/investors',
    label: 'Investors',
    icon: Users,
    roles: ['superadmin', 'admin', 'support_manager'],
  },
  {
    id: 'compliance',
    label: 'Compliance',
    icon: ShieldCheck,
    roles: ['superadmin', 'admin'],
    children: [
      {
        id: 'approve-companies',
        path: '/compliance/approve-companies',
        label: 'Approve Corporate',
        icon: FileCheck,
        roles: ['superadmin', 'admin'],
      },
      {
        id: 'kyc-management',
        path: '/compliance/kyc',
        label: 'KYC Management',
        icon: FileCheck,
        roles: ['superadmin', 'admin', 'support_manager'],
      },
    ],
  },
  {
    id: 'investments',
    path: '/investments',
    label: 'Investments',
    icon: Banknote,
    roles: ['superadmin', 'admin'],
  },
  {
    id: 'transactions',
    path: '/transactions',
    label: 'Transactions',
    icon: BarChart3,
    roles: ['superadmin', 'admin'],
  },
  {
    id: 'loan-management',
    path: '/loan-management',
    label: 'Loan Management',
    icon: Banknote,
    roles: ['superadmin', 'admin'],
  },
  {
    id: 'refer-earn-reports',
    path: '/refer-earn-reports',
    label: 'Refer & Earn Reports',
    icon: Gift,
    roles: ['superadmin', 'admin'],
  },
  {
    id: 'subscription',
    path: '/subscription',
    label: 'Subscription',
    icon: BarChart3,
    roles: ['superadmin', 'admin'],
  },
  {
    id: 'manage-announcements',
    path: '/manage-announcements',
    label: 'Manage Announcement',
    icon: Megaphone,
    roles: ['superadmin', 'admin'],
  },
  {
    id: 'service-management',
    path: '/service-management',
    label: 'Service Management',
    icon: Settings,
    roles: ['superadmin', 'admin'],
  },
  {
    id: 'support',
    path: '/support',
    label: 'Support',
    icon: Headphones,
    roles: ['superadmin', 'admin', 'support_manager'],
  },
  {
    id: 'audit',
    path: '/audit',
    label: 'Audit Logs',
    icon: ClipboardList,
    roles: ['superadmin'],
  },
  {
    id: 'rbac',
    path: '/rbac',
    label: 'RBAC',
    icon: ShieldCheck,
    roles: ['superadmin', 'admin'],
  },
]

export function filterNavigationByRole(
  items: AdminNavItem[],
  role?: AdminRole | null
): AdminNavItem[] {
  if (!role) {
    return []
  }

  return items.reduce<AdminNavItem[]>((acc, item) => {
    if (!item.roles.includes(role)) {
      return acc
    }

    if (!item.children) {
      acc.push(item)
      return acc
    }

    const children = filterNavigationByRole(item.children, role)

    if (children.length > 0) {
      acc.push({
        ...item,
        children,
      })
    }

    return acc
  }, [])
}
