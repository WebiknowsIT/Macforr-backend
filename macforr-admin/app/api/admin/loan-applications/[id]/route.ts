import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type { LoanApplicationDetailsResponse } from '@/types/loans'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function GET(_request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(
    () =>
      adminBackendRequest<LoanApplicationDetailsResponse>(
        `/admin/loan-applications/${id}`,
        { method: 'GET' }
      ),
    'Unable to fetch loan application.'
  )
}
