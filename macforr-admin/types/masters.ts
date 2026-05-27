export type MasterStatus = 'active' | 'inactive'
export type CompanySource = 'system' | 'external' | 'corporate'

export type Sector = {
  id: number
  name: string
  slug: string
  description: string | null
  icon_url: string | null
  display_order: number
  status: MasterStatus
  created_at: string
  updated_at?: string
}

export type SectorOption = {
  id: number
  name: string
  slug: string
}

export type SectorMutationPayload = {
  name: string
  slug?: string
  description?: string
  iconUrl?: string
  displayOrder?: number
  status?: MasterStatus
}

export type CompanyFundamentals = {
  exchange?: string | null
  market_cap?: string | null
  pe_ratio?: number | null
  pb_ratio?: number | null
  roe?: number | null
  dividend_yield?: number | null
  face_value?: number | null
  eps?: number | null
}

export type CompanyBoardMember = {
  id?: number
  name: string
  designation: string
  sort_order?: number
}

export type CompanyDocument = {
  id?: number
  category: string
  label: string
  file_url: string
  sort_order?: number
}

export type Company = {
  id: number
  sectorId: number
  sectorName: string | null
  name: string
  legalName: string | null
  symbol: string | null
  logoUrl: string | null
  about: string | null
  strengths: string[]
  weaknesses: string[]
  corporateId: number | null
  source: CompanySource
  status: MasterStatus
  displayOrder: number
  createdAt: string
  updatedAt?: string
  fundamentals?: CompanyFundamentals | null
  boardMembers?: CompanyBoardMember[]
  documents?: CompanyDocument[]
}

export type CompanyMutationPayload = {
  sectorId: number
  name: string
  legalName?: string
  symbol?: string
  logoUrl?: string
  about?: string
  strengths?: string[]
  weaknesses?: string[]
  corporateId?: number | null
  source?: CompanySource
  status?: MasterStatus
  displayOrder?: number
  fundamentals?: {
    exchange?: string
    marketCap?: string
    peRatio?: number | null
    pbRatio?: number | null
    roe?: number | null
    dividendYield?: number | null
    faceValue?: number | null
    eps?: number | null
  }
  boardMembers?: Array<{
    name: string
    designation: string
    sortOrder?: number
  }>
  documents?: Array<{
    category: string
    label: string
    fileUrl: string
    sortOrder?: number
  }>
}

export type PaginatedResponse<T> = {
  success: boolean
  message: string
  data: {
    items: T[]
    pagination: {
      page: number
      limit: number
      total: number
    }
  }
}

export type SectorDetailsResponse = {
  success: boolean
  message: string
  data: Sector
}

export type SectorMutationResponse = SectorDetailsResponse

export type SectorOptionsResponse = {
  success: boolean
  message: string
  data: SectorOption[]
}

export type CompanyDetailsResponse = {
  success: boolean
  message: string
  data: Company
}

export type CompanyMutationResponse = CompanyDetailsResponse
