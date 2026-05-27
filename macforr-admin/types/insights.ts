export type InsightStatus = 'draft' | 'published'

export type Insight = {
  id: number
  companyId: number | null
  companyName: string | null
  unlistedShareId: number | null
  unlistedShareName: string | null
  title: string
  summary: string | null
  content?: string | null
  articleUrl: string | null
  thumbnailUrl: string | null
  status: InsightStatus
  isFeatured: boolean
  publishedAt: string | null
  createdAt?: string
  updatedAt?: string
}

export type InsightMutationPayload = {
  companyId?: number | null
  unlistedShareId?: number | null
  title: string
  summary?: string
  content?: string
  articleUrl?: string
  thumbnailUrl?: string
  status?: InsightStatus
  isFeatured?: boolean
  publishedAt?: string | null
}

export type PaginatedInsightsResponse = {
  success: boolean
  message: string
  data: {
    statuses: InsightStatus[]
    items: Insight[]
    pagination: { page: number; limit: number; total: number }
  }
}

export type InsightDetailsResponse = {
  success: boolean
  message: string
  data: Insight
}

export type InsightMutationResponse = InsightDetailsResponse
