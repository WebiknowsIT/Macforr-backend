export type UnlistedShareType = 'unlisted_share'
export type UnlistedShareSource = 'corporate' | 'external' | 'system'
export type UnlistedShareStatus = 'active' | 'inactive' | 'blocked'

export type UnlistedSharePricingTier = {
  id?: number
  minQty: number
  maxQty: number | null
  ratePerShare: number
  isActive?: boolean
  sortOrder?: number
}

export type UnlistedShare = {
  id: number
  companyId: number | null
  companyName: string | null
  sectorName: string | null
  companyLogoUrl: string | null
  corporateId: number | null
  type: UnlistedShareType
  source: UnlistedShareSource
  externalId: string | null
  name: string
  price: number
  availableQty: number
  minPurchaseQty: number
  settlementDate: string | null
  displayOrder: number
  isPrivate: boolean
  status: UnlistedShareStatus
  createdAt: string
  updatedAt?: string
  pricingTiers?: UnlistedSharePricingTier[]
}

export type CompanyOption = {
  id: number
  name: string
  sector_name: string | null
}

export type UnlistedShareMutationPayload = {
  companyId?: number | null
  type: UnlistedShareType
  source: UnlistedShareSource
  name: string
  price: number
  availableQty?: number
  minPurchaseQty?: number
  settlementDate?: string | null
  displayOrder?: number
  isPrivate?: boolean
  status?: UnlistedShareStatus
  externalId?: string | null
  corporateId?: number | null
  pricingTiers?: Array<{
    minQty: number
    maxQty?: number | null
    ratePerShare: number
    sortOrder?: number
  }>
}

export type PaginatedUnlistedSharesResponse = {
  success: boolean
  message: string
  data: {
    filters: { types: UnlistedShareType[]; statuses: UnlistedShareStatus[] }
    items: UnlistedShare[]
    pagination: { page: number; limit: number; total: number }
  }
}

export type UnlistedShareDetailsResponse = {
  success: boolean
  message: string
  data: UnlistedShare
}

export type UnlistedShareMutationResponse = UnlistedShareDetailsResponse

export type CompanyOptionsResponse = {
  success: boolean
  message: string
  data: CompanyOption[]
}
