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

export type LookupMaster = {
  id: number
  name: string
  slug: string
  description: string | null
  display_order: number
  status: MasterStatus
  created_at: string
  updated_at?: string
  industry_id?: number | null
  industry_name?: string | null
  category_id?: number | null
  category_name?: string | null
  state_id?: number | null
  state_name?: string | null
}

export type LookupMasterOption = {
  id: number
  name: string
  slug: string
  industry_id?: number | null
  category_id?: number | null
  state_id?: number | null
}

export type LookupMasterMutationPayload = {
  name: string
  slug?: string
  description?: string
  displayOrder?: number
  status?: MasterStatus
  industryId?: number | null
  categoryId?: number | null
  stateId?: number | null
}

export type LookupMasterDetailsResponse = {
  success: boolean
  message: string
  data: LookupMaster
}

export type LookupMasterMutationResponse = LookupMasterDetailsResponse

export type LookupMasterOptionsResponse = {
  success: boolean
  message: string
  data: LookupMasterOption[]
}

export type CorporateCoverage = {
  id: number
  name: string
}

export type CorporateHolding = {
  id: number
  type: 'gold' | 'silver' | 'unlisted_share' | 'fd' | 'ipo' | string
  name: string
  invested_amount: number
  current_value: number
  change_percent: number
  meta?: Record<string, unknown> | null
  status?: string
}

export type CorporateDocumentItem = {
  id: number
  source?: 'corporate' | 'kyc' | string
  type: string
  label?: string | null
  document_number: string | null
  file_url: string | null
  status: string
  editable?: boolean
  created_at?: string
}

export type CorporatePortfolioSummary = {
  total_invested: number
  current_value: number
  change_percent: number
}

export type AdminCorporate = {
  id: number
  company_name: string
  registration_number: string | null
  company_type: string | null
  kyc_status: string
  status: string
  step_completed?: number
  tagline?: string | null
  cover_image?: string | null
  description?: string | null
  established?: string | null
  website?: string | null
  linkedin?: string | null
  head_office?: string | null
  map_image?: string | null
  logo_url?: string | null
  bio?: string | null
  work_location?: string | null
  intro_video_url?: string | null
  is_profile_verified?: boolean
  boost_enabled?: boolean
  boost_message?: string | null
  boost_discount_percent?: number | null
  industry_id: number | null
  industry_name: string | null
  category_id?: number | null
  category_name?: string | null
  sub_category_id: number | null
  sub_category_name: string | null
  subcategory_id?: number | null
  subcategory_name?: string | null
  business_type_id: number | null
  business_type_name: string | null
  coverages: CorporateCoverage[]
  holdings?: CorporateHolding[]
  documents?: CorporateDocumentItem[]
  portfolio?: CorporatePortfolioSummary
  user_id: number | null
  contact_name: string | null
  email: string | null
  phone: string | null
  address?: string | null
  corporate_status?: string
  created_at: string
  updated_at?: string
}

export type CorporateHoldingInput = {
  type: string
  name: string
  investedAmount?: number
  currentValue?: number
  changePercent?: number
  invested_amount?: number
  current_value?: number
  change_percent?: number
  meta?: Record<string, unknown> | null
  status?: string
}

export type CorporateUpdatePayload = {
  companyName?: string
  registrationNumber?: string | null
  companyType?: string | null
  address?: string | null
  status?: string
  tagline?: string | null
  coverImage?: string | null
  description?: string | null
  established?: string | null
  website?: string | null
  linkedin?: string | null
  headOffice?: string | null
  mapImage?: string | null
  logoUrl?: string | null
  bio?: string | null
  workLocation?: string | null
  introVideoUrl?: string | null
  isProfileVerified?: boolean
  boostEnabled?: boolean
  boostMessage?: string | null
  boostDiscountPercent?: number | null
  contactName?: string
  industryId?: number | null
  subCategoryId?: number | null
  businessTypeId?: number | null
  coverageIds?: number[]
  holdings?: CorporateHoldingInput[]
}

export type CorporateDetailsResponse = {
  success: boolean
  message: string
  data: AdminCorporate
}

export type CorporateMutationResponse = CorporateDetailsResponse
