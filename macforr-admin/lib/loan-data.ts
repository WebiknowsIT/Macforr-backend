export type LoanProductStatus = 'active' | 'draft' | 'closed'
export type LoanApplicationStatus =
  | 'pending'
  | 'approved'
  | 'follow_up'
  | 'rejected'
  | 'disbursed'

export type LoanProduct = {
  id: string
  title: string
  category: string
  industry: string[]
  amountRange: string
  interestRate: string
  tenure: string
  applications: number
  approvedCount: number
  status: LoanProductStatus
  createdAt: string
  description: string
  minCibil: number
}

export type LoanApplication = {
  id: string
  loanId: string
  applicantName: string
  email: string
  phone: string
  company: string
  requestedAmount: number
  monthlyIncome: number
  cibilScore: number
  status: LoanApplicationStatus
  appliedAt: string
  note: string
}

export const loanProducts: LoanProduct[] = [
  {
    id: 'loan-001',
    title: 'Personal Loan Prime',
    category: 'Personal Loan',
    industry: ['Retail Banking', 'Consumer Finance'],
    amountRange: 'Rs 1L - Rs 8L',
    interestRate: '10.5% - 13%',
    tenure: '12 to 48 months',
    applications: 24,
    approvedCount: 16,
    status: 'active',
    createdAt: '2024-03-10',
    description: 'Quick unsecured personal loan product for salaried applicants.',
    minCibil: 700,
  },
  {
    id: 'loan-002',
    title: 'MSME Growth Loan',
    category: 'Business Loan',
    industry: ['MSME Finance', 'Business Lending'],
    amountRange: 'Rs 5L - Rs 25L',
    interestRate: '12% - 15%',
    tenure: '24 to 60 months',
    applications: 18,
    approvedCount: 9,
    status: 'active',
    createdAt: '2024-02-18',
    description: 'Working capital and expansion loan for small businesses.',
    minCibil: 680,
  },
  {
    id: 'loan-003',
    title: 'Education Support Loan',
    category: 'Education Loan',
    industry: ['Education Finance'],
    amountRange: 'Rs 2L - Rs 12L',
    interestRate: '9% - 11%',
    tenure: '36 to 84 months',
    applications: 11,
    approvedCount: 5,
    status: 'draft',
    createdAt: '2024-03-26',
    description: 'Structured loan program for higher education financing.',
    minCibil: 650,
  },
]

export const loanApplications: LoanApplication[] = [
  {
    id: 'app-001',
    loanId: 'loan-001',
    applicantName: 'Rajesh Kumar',
    email: 'rajesh.k@email.com',
    phone: '+91 98765 11111',
    company: 'TechVentures India Pvt Ltd',
    requestedAmount: 500000,
    monthlyIncome: 95000,
    cibilScore: 748,
    status: 'approved',
    appliedAt: '2024-03-14',
    note: 'Income and bureau match policy. Ready for disbursal review.',
  },
  {
    id: 'app-002',
    loanId: 'loan-001',
    applicantName: 'Priya Sharma',
    email: 'priya.s@email.com',
    phone: '+91 98765 22222',
    company: 'GreenEnergy Ltd',
    requestedAmount: 350000,
    monthlyIncome: 72000,
    cibilScore: 702,
    status: 'follow_up',
    appliedAt: '2024-03-18',
    note: 'Need latest salary slip and bank statement before final decision.',
  },
  {
    id: 'app-003',
    loanId: 'loan-002',
    applicantName: 'Amit Patel',
    email: 'amit.p@email.com',
    phone: '+91 98765 33333',
    company: 'FinCorp Solutions Ltd',
    requestedAmount: 1200000,
    monthlyIncome: 180000,
    cibilScore: 689,
    status: 'pending',
    appliedAt: '2024-03-20',
    note: 'Initial review pending business cash-flow verification.',
  },
  {
    id: 'app-004',
    loanId: 'loan-002',
    applicantName: 'Sunita Verma',
    email: 'sunita.v@email.com',
    phone: '+91 98765 44444',
    company: 'Healthcare Systems',
    requestedAmount: 1800000,
    monthlyIncome: 210000,
    cibilScore: 731,
    status: 'disbursed',
    appliedAt: '2024-03-09',
    note: 'Loan sanctioned and disbursed after final operations approval.',
  },
  {
    id: 'app-005',
    loanId: 'loan-003',
    applicantName: 'Vikram Singh',
    email: 'vikram.s@email.com',
    phone: '+91 98765 55555',
    company: 'Global Investments Group',
    requestedAmount: 600000,
    monthlyIncome: 55000,
    cibilScore: 642,
    status: 'pending',
    appliedAt: '2024-03-27',
    note: 'Waiting for co-applicant document upload.',
  },
]

export function getLoanById(id: string) {
  return loanProducts.find((loan) => loan.id === id)
}

export function getApplicationsByLoanId(loanId: string) {
  return loanApplications.filter((application) => application.loanId === loanId)
}
