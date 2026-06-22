import { requestJson } from '@/services/admin-api/client'
import type {
  TransactionDetailsResponse,
  TransactionsListResponse,
} from '@/types/transactions'

type ListTransactionsParams = {
  search?: string
  status?: string
  type?: string
  page?: number
}

function toQueryString(params: ListTransactionsParams) {
  const searchParams = new URLSearchParams()
  if (params.search !== undefined) searchParams.set('search', params.search)
  if (params.status !== undefined) searchParams.set('status', params.status)
  if (params.type !== undefined) searchParams.set('type', params.type)
  if (params.page !== undefined) searchParams.set('page', String(params.page))
  return searchParams.toString()
}

export function listTransactions(params: ListTransactionsParams = {}) {
  const query = toQueryString(params)
  return requestJson<TransactionsListResponse>(
    `/api/admin/transactions${query ? `?${query}` : ''}`,
    {
      method: 'GET',
    }
  )
}

export function getTransaction(id: string) {
  return requestJson<TransactionDetailsResponse>(`/api/admin/transactions/${id}`, {
    method: 'GET',
  })
}
