export type ReelStatus = 'active' | 'inactive'

export type Reel = {
  id: number
  corporateId: number
  videoUri: string
  sponsored: boolean
  company: string | null
  logo: string | null
  postedAgo: string | null
  location: string | null
  category: string | null
  description: string | null
  contact: string | null
  email: string | null
  status: ReelStatus
  createdAt: string
  updatedAt?: string
}

export type ReelMutationPayload = {
  corporateId: number
  videoUri: string
  sponsored?: boolean
  status?: ReelStatus
}

export type PaginatedReelsResponse = {
  success: boolean
  message: string
  data: {
    items: Reel[]
    pagination: {
      page: number
      limit: number
      total: number
    }
  }
}

export type ReelDetailsResponse = {
  success: boolean
  message: string
  data: Reel
}

export type ReelMutationResponse = ReelDetailsResponse

export type CorporateOption = {
  id: number
  name: string
  logoUrl: string | null
  description: string | null
  headOffice: string | null
  address: string | null
  subCategoryName: string | null
  email: string | null
  phone: string | null
}

export type CorporateOptionsResponse = {
  success: boolean
  message: string
  data: CorporateOption[]
}
