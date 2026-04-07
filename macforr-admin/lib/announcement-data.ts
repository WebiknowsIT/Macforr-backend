export type AnnouncementAudience = 'corporate' | 'investor' | 'both'
export type AnnouncementStatus = 'active' | 'scheduled' | 'draft'
export type AnnouncementCategory = 'finance' | 'system' | 'compliance' | 'product' | 'general'

export type AnnouncementRecord = {
  id: string
  title: string
  content: string
  category: AnnouncementCategory
  audience: AnnouncementAudience
  status: AnnouncementStatus
  publishedDate: string | null
  views: number
}

export const announcements: AnnouncementRecord[] = [
  {
    id: 'ANN001',
    title: 'Quarterly dividend payout schedule updated',
    content: 'Updated payout cycle has been published for all active unlisted share holders and treasury investors.',
    category: 'finance',
    audience: 'both',
    status: 'active',
    publishedDate: '2026-03-20',
    views: 1245,
  },
  {
    id: 'ANN002',
    title: 'Corporate KYC resubmission required',
    content: 'Companies with expired incorporation documents must re-upload compliance records before April review.',
    category: 'compliance',
    audience: 'corporate',
    status: 'active',
    publishedDate: '2026-03-18',
    views: 856,
  },
  {
    id: 'ANN003',
    title: 'Investor gold allocation window open',
    content: 'Retail investors can now place fresh gold allocations during the upcoming monthly booking cycle.',
    category: 'product',
    audience: 'investor',
    status: 'active',
    publishedDate: '2026-03-15',
    views: 2134,
  },
  {
    id: 'ANN004',
    title: 'Platform maintenance for wallet settlement',
    content: 'Wallet reconciliation services will be temporarily unavailable during the scheduled maintenance window.',
    category: 'system',
    audience: 'both',
    status: 'scheduled',
    publishedDate: '2026-03-30',
    views: 0,
  },
  {
    id: 'ANN005',
    title: 'Upcoming fixed deposit campaign',
    content: 'Draft campaign prepared for high-yield FD placement communication to verified investors.',
    category: 'general',
    audience: 'investor',
    status: 'draft',
    publishedDate: null,
    views: 0,
  },
]

export function getAnnouncementById(id: string) {
  return announcements.find((announcement) => announcement.id === id)
}
