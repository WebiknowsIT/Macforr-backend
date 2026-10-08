export type BackendTransactionStatus =
  | 'pending'
  | 'processing'
  | 'success'
  | 'failed'
  | 'cancelled'

export type BackendTransactionType =
  | 'buy'
  | 'sell'
  | 'deposit'
  | 'withdrawal'
  | 'fee'

export type AdminTransaction = {
  id: number
  userId: number
  investorId: number | null
  unlistedShareId: number | null
  investorName: string | null
  investorEmail: string | null
  investorPhone?: string | null
  unlistedShareName: string | null
  companyName?: string | null
  amount: number
  price: number | null
  quantity: number | null
  type: BackendTransactionType
  direction: 'credit' | 'debit'
  status: BackendTransactionStatus
  approvalStatus?: string | null
  approvalLabel?: string | null
  referenceNo: string | null
  remarks: string | null
  externalTxnId?: string | null
  externalResponse?: unknown
  createdAt: string
  updatedAt?: string
}

export type TransactionsListResponse = {
  success: boolean
  message: string
  data: {
    statuses: BackendTransactionStatus[]
    types: BackendTransactionType[]
    items: AdminTransaction[]
    pagination: {
      page: number
      limit: number
      total: number
    }
  }
}

export type TransactionDetailsResponse = {
  success: boolean
  message: string
  data: AdminTransaction
}
