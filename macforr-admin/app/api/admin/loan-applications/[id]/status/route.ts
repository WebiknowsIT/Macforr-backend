import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  LoanApplicationDetailsResponse,
  UpdateLoanApplicationStatusPayload,
} from '@/types/loans'

type RouteContext = {
  params: Promise<{ id: string }>
}

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params

  return proxyAdminJson(async () => {
    const body = (await request.json()) as UpdateLoanApplicationStatusPayload
    return adminBackendRequest<LoanApplicationDetailsResponse>(
      `/admin/loan-applications/${id}/status`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      }
    )
  }, 'Unable to update loan application status.')
}
