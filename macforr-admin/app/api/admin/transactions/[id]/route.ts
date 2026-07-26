import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { TransactionDetailsResponse } from '@/types/transactions'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(
    () =>
      adminBackendRequest<TransactionDetailsResponse>(
        `/admin/transactions/${id}`,
        { method: 'GET' }
      ),
    'Unable to fetch transaction.'
  )
}
