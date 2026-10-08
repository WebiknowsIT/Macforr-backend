import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { TransactionDetailsResponse } from '@/types/transactions'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function POST(request: Request, context: RouteContext) {
  const { id } = await context.params
  const body = (await request.json().catch(() => ({}))) as { remarks?: string }

  return proxyAdminJson(
    () =>
      adminBackendRequest<TransactionDetailsResponse>(
        `/admin/transactions/${id}/reject`,
        {
          method: 'POST',
          body: JSON.stringify({ remarks: body.remarks ?? '' }),
        }
      ),
    'Unable to reject the purchase request.'
  )
}
