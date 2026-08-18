export type LoanProductStatus = 'active' | 'inactive' | 'draft' | 'closed' | string

export type LoanApplicationStatus =
  | 'applied'
  | 'under_review'
  | 'approved'
  | 'rejected'
  | 'disbursed'
  | 'active'
  | 'closed'
  | string

export type AdminLoan = {
  id: number
  title: string
  companyName: string | null
  category: string | null
  loanType: string | null
  maxFunding: number | null
  fundingText: string | null
  interestRate: number | null
  tenureMonths: number | null
  emiAmount: number | null
  processingTime: string | null
  tags: string[]
  flexibility: string | null
  approvalScore: number | null
  badge: string | null
  logoUrl: string | null
  description: string | null
  minCibil: number | null
  charges: Record<string, unknown>
  documentsRequired: string[]
  loanProcess: string[]
  industries: string[]
  displayOrder: number
  isFeatured: boolean
  status: LoanProductStatus
  applications: number
  approvedCount: number
  createdAt?: string
  updatedAt?: string
}

export type LoanMutationPayload = {
  title: string
  companyName: string
  category?: string
  loanType?: string
  maxFunding?: number | null
  fundingText?: string
  interestRate?: number | null
  tenureMonths?: number | null
  emiAmount?: number | null
  processingTime?: string
  tags?: string[]
  flexibility?: string
  approvalScore?: number | null
  badge?: string
  logoUrl?: string
  description?: string
  minCibil?: number | null
  charges?: Record<string, unknown>
  documentsRequired?: string[]
  loanProcess?: string[]
  industries?: string[]
  displayOrder?: number
  isFeatured?: boolean
  status?: LoanProductStatus
  remarks?: string
}

export type AdminLoanApplication = {
  id: number
  loanId: number
  loanTitle: string | null
  companyName: string | null
  applicantName: string | null
  email: string | null
  phone: string | null
  company: string | null
  requestedAmount: number
  requestedTenure: number | null
  status: LoanApplicationStatus
  referenceCode: string | null
  appliedAt: string
  note: string | null
}

export type UpdateLoanApplicationStatusPayload = {
  status: LoanApplicationStatus
  approvedAmount?: number
  interestRate?: number
  tenureMonths?: number
  emiAmount?: number
  rejectionReason?: string
  note?: string
}

export type PaginatedLoansResponse = {
  success: boolean
  message: string
  data: {
    items: AdminLoan[]
    pagination: {
      page: number
      limit: number
      total: number
    }
  }
}

export type LoanDetailsResponse = {
  success: boolean
  message: string
  data: AdminLoan
}

export type LoanMutationResponse = {
  success: boolean
  message: string
  data: AdminLoan | []
}

export type PaginatedLoanApplicationsResponse = {
  success: boolean
  message: string
  data: {
    items: AdminLoanApplication[]
    pagination: {
      page: number
      limit: number
      total: number
    }
  }
}

export type LoanApplicationDetailsResponse = {
  success: boolean
  message: string
  data: AdminLoanApplication
}
