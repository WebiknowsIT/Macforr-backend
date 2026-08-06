export type DashboardPeriod =
  | '7d'
  | '30d'
  | 'monthly'
  | 'quarterly'
  | 'yearly'
  | 'custom'

export type DashboardFilters = {
  period: DashboardPeriod | string
  label: string
  dateFrom: string
  dateTo: string
  bucket: 'day' | 'week' | 'month' | string
}

export type DashboardCounts = {
  totalUsers: number
  systemUsers: number
  investors: number
  corporates: number
  activeUsers: number
  kycPending: number
}

export type DashboardPeriodStats = {
  newUsers: number
  newInvestors: number
  newCorporates: number
  loanApplications: number
  transactions: number
  transactionVolume: number
  cardApplications: number
  cardsAssigned: number
  kycPendingInvestors: number
  kycPendingCorporates: number
}

export type DashboardSeriesPoint = {
  label: string
  count?: number
  amount?: number
  investors?: number
  corporates?: number
  users?: number
}

export type DashboardDistributionPoint = {
  name: string
  value: number
}

export type DashboardRecentUser = {
  id: number | string
  name: string | null
  email: string | null
  phone: string | null
  role: string | null
  status: string | null
  created_at: string
}

export type DashboardActivity = {
  id: number | string
  module: string | null
  action: string | null
  status: string | null
  userRole: string | null
  referenceType: string | null
  createdAt: string
  meta?: unknown
}

export type DashboardData = {
  filters: DashboardFilters
  counts: DashboardCounts
  periodStats: DashboardPeriodStats
  charts: {
    userGrowth: DashboardSeriesPoint[]
    transactions: DashboardSeriesPoint[]
    loanStatusDistribution: DashboardDistributionPoint[]
    cardStatusDistribution: DashboardDistributionPoint[]
  }
  recentUsers: DashboardRecentUser[]
  recentActivity: DashboardActivity[]
}

export type DashboardResponse = {
  success: boolean
  message: string
  data: DashboardData
}

export type DashboardQuery = {
  period?: DashboardPeriod | string
  dateFrom?: string
  dateTo?: string
  year?: number | string
  quarter?: number | string
}
