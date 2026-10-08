import type { LucideIcon } from 'lucide-react'
import {
  Banknote,
  BarChart3,
  Boxes,
  Building2,
  ClipboardList,
  CreditCard,
  Factory,
  FileCheck,
  Layers,
  Gift,
  Headphones,
  Landmark,
  LayoutDashboard,
  Megaphone,
  Settings,
  ShieldCheck,
  MapPinned,
  Tags,
  Users,
} from 'lucide-react'

import type { AdminRole } from '@/types/auth'

export type SidebarItem = {
  id: string
  label: string
  path?: string
  icon: LucideIcon
  children?: SidebarItem[]
}

const allAdminMenus: SidebarItem[] = [
  { id: 'dashboard', path: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'user', path: '/user', label: 'User', icon: Users },
  { id: 'corporates', path: '/corporates', label: 'Corporates', icon: Building2 },
  { id: 'investors', path: '/investors', label: 'Investors', icon: Users },
  {
    id: 'compliance',
    label: 'Compliance',
    icon: ShieldCheck,
    children: [
      {
        id: 'approve-companies',
        path: '/compliance/approve-companies',
        label: 'Approve Corporate',
        icon: FileCheck,
      },
      { id: 'kyc-management', path: '/compliance/kyc', label: 'KYC Management', icon: FileCheck },
    ],
  },
  {
    id: 'masters',
    label: 'Unlisted Master',
    icon: Boxes,
    children: [
      { id: 'sectors', path: '/masters/sectors', label: 'Sectors', icon: Building2 },
      { id: 'companies', path: '/masters/companies', label: 'Companies', icon: Factory },
      { id: 'unlisted-shares', path: '/masters/unlisted-shares', label: 'Shares', icon: Layers },
      {
        id: 'unlisted-share-orders',
        path: '/unlisted-share-orders',
        label: 'Share Orders',
        icon: FileCheck,
      },
    ],
  },
  {
    id: 'corporate-masters',
    label: 'Masters',
    icon: Tags,
    children: [
      { id: 'categories', path: '/masters/categories', label: 'Industry Categories', icon: Factory },
      {
        id: 'subcategories',
        path: '/masters/subcategories',
        label: 'Sub Industry Categories',
        icon: Layers,
      },
      {
        id: 'business-types',
        path: '/masters/business-types',
        label: 'Business Types',
        icon: Boxes,
      },
      { id: 'states', path: '/masters/states', label: 'States', icon: MapPinned },
      { id: 'cities', path: '/masters/cities', label: 'Cities', icon: Landmark },
    ],
  },
  { id: 'investments', path: '/investments', label: 'Investments', icon: Banknote },
  { id: 'transactions', path: '/transactions', label: 'Transactions', icon: BarChart3 },
  {
    id: 'loan-management',
    label: 'Loan Management',
    icon: Banknote,
    children: [
      {
        id: 'loan-products',
        path: '/loan-management',
        label: 'Loan Products',
        icon: Banknote,
      },
      {
        id: 'loan-applications',
        path: '/loan-management/applications',
        label: 'Applications',
        icon: FileCheck,
      },
    ],
  },
  {
    id: 'corporate-cards',
    label: 'Corporate Cards',
    icon: CreditCard,
    children: [
      {
        id: 'corporate-card-products',
        path: '/corporate-cards',
        label: 'Card Products',
        icon: CreditCard,
      },
      {
        id: 'corporate-card-applications',
        path: '/corporate-cards/applications',
        label: 'Applications',
        icon: FileCheck,
      },
    ],
  },
  { id: 'refer-earn-reports', path: '/refer-earn-reports', label: 'Refer & Earn Reports', icon: Gift },
  { id: 'subscription', path: '/subscription', label: 'Subscription', icon: BarChart3 },
  { id: 'insights', path: '/insights', label: 'Insights', icon: Megaphone },
  { id: 'manage-announcements', path: '/manage-announcements', label: 'Manage Announcement', icon: Megaphone },
  { id: 'service-management', path: '/service-management', label: 'Service Management', icon: Settings },
  { id: 'support', path: '/support', label: 'Support', icon: Headphones },
]

const adminMenus = allAdminMenus.filter((item) => item.id !== 'audit')

const superadminMenus = [
  ...allAdminMenus,
  { id: 'audit', path: '/audit', label: 'Audit Logs', icon: ClipboardList },
]

const supportManagerMenus = allAdminMenus.filter((item) =>
  ['dashboard', 'investors', 'support', 'compliance'].includes(item.id)
)

const corporateMenus: SidebarItem[] = [
  { id: 'corporate-dashboard', path: '/corporate/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'corporate-profile', path: '/corporate/profile', label: 'Profile', icon: Building2 },
]

const investorMenus: SidebarItem[] = [
  { id: 'investor-dashboard', path: '/investor/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'investor-portfolio', path: '/investor/portfolio', label: 'Portfolio', icon: BarChart3 },
]

export const sidebarByRole: Record<AdminRole, SidebarItem[]> = {
  superadmin: superadminMenus,
  admin: adminMenus,
  support_manager: supportManagerMenus,
  corporate: corporateMenus,
  investor: investorMenus,
}
