export type CorporateCardStatus = 'active' | 'inactive' | 'draft'

export type CorporateCardApplicationStatus =
  | 'applied'
  | 'under_review'
  | 'assigned'
  | 'rejected'

export type CorporateCard = {
  id: number
  bank: string
  subtitle: string
  logoUrl: string | null
  cardImageUrl: string | null
  logoText: string | null
  network: string | null
  creditLimit: string | null
  joiningFee: string | null
  annualFee: string | null
  employeeCards: string | null
  rewards: string | null
  travelBenefits: string | null
  loungeAccess: string | null
  expenseControls: string | null
  reportingDashboard: string | null
  intlBanking: string | null
  recommended: boolean
  bestFor: string[]
  /** Key Benefits tab — "Why Businesses Choose This Card" */
  keyBenefits: string[]
  quickBenefits?: string[]
  features: {
    creditLimit?: string | null
    employeeCards?: string | null
    virtualCards?: string | null
    spendingControls?: string | null
    approvalWorkflow?: string | null
    expenseAnalytics?: string | null
    [key: string]: string | null | undefined
  }
  rewardsBenefits: {
    cashback?: string | null
    travelBenefits?: string | null
    fuelBenefits?: string | null
    businessOffers?: string | null
    rewardPoints?: string | null
    [key: string]: string | null | undefined
  }
  chargesFees: {
    joiningFee?: string | null
    annualFee?: string | null
    foreignTxnFee?: string | null
    lateFee?: string | null
    termsUrl?: string | null
    [key: string]: string | null | undefined
  }
  eligibility: string[]
  documents: string[]
  documentsNote?: string | null
  termsUrl?: string | null
  status: CorporateCardStatus
  displayOrder: number
  applications?: number
  assignedCount?: number
  createdAt?: string
  updatedAt?: string
}

export type CorporateCardOption = {
  id: number
  label: string
  bank: string
  subtitle: string
  logoText: string | null
  logoUrl: string | null
  cardImageUrl?: string | null
}

export type CorporateCardMutationPayload = {
  bank: string
  subtitle: string
  logoUrl?: string
  cardImageUrl?: string
  logoText?: string
  network?: string
  creditLimit?: string
  joiningFee?: string
  annualFee?: string
  employeeCards?: string
  rewards?: string
  travelBenefits?: string
  loungeAccess?: string
  expenseControls?: string
  reportingDashboard?: string
  intlBanking?: string
  recommended?: boolean
  bestFor?: string[]
  keyBenefits?: string[]
  quickBenefits?: string[]
  features?: Record<string, string>
  rewardsBenefits?: Record<string, string>
  chargesFees?: Record<string, string>
  eligibility?: string[]
  documents?: string[]
  documentsNote?: string
  termsUrl?: string
  status?: CorporateCardStatus
  displayOrder?: number
}

export type CorporateCardApplication = {
  id: number
  referenceCode: string | null
  status: CorporateCardApplicationStatus
  corporateCardId: number
  bank: string | null
  subtitle: string | null
  creditLimit: string | null
  annualFee: string | null
  applicantName: string | null
  email: string | null
  phone: string | null
  companyName: string | null
  corporateId: number
  kycStatus: string | null
  signupStep: number | null
  signupCompleted: boolean
  authorizedProfileShare: boolean
  eligibilityNote: string | null
  rejectionReason: string | null
  eligibilitySnapshot: Record<string, unknown> | null
  appliedAt: string
  reviewedAt?: string | null
  assignedAt?: string | null
}

export type CorporateCardApplicationDetails = CorporateCardApplication & {
  cardEligibilityRequirements: string[]
  companyProfile: {
    registrationNumber: string | null
    companyType: string | null
    kycStatus: string | null
    signupCompleted: boolean
  }
}

export type PaginatedCorporateCardsResponse = {
  success: boolean
  message: string
  data: {
    items: CorporateCard[]
    pagination: {
      page: number
      limit: number
      total: number
    }
  }
}

export type CorporateCardDetailsResponse = {
  success: boolean
  message: string
  data: CorporateCard
}

export type CorporateCardMutationResponse = CorporateCardDetailsResponse

export type CorporateCardOptionsResponse = {
  success: boolean
  message: string
  data: CorporateCardOption[]
}

export type ApplicationStatusCounts = {
  all: number
  applied: number
  under_review: number
  assigned: number
  rejected: number
}

export type PaginatedApplicationsResponse = {
  success: boolean
  message: string
  data: {
    statusCounts: ApplicationStatusCounts
    items: CorporateCardApplication[]
    pagination: {
      page: number
      limit: number
      total: number
    }
  }
}

export type ApplicationDetailsResponse = {
  success: boolean
  message: string
  data: CorporateCardApplicationDetails
}

export type ReviewApplicationPayload = {
  status: 'under_review' | 'assigned' | 'rejected'
  eligibilityNote?: string
  rejectionReason?: string
}
