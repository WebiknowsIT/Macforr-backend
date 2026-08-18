import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'

type RouteContext = {
  params: Promise<{ id: string; documentId: string }>
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id, documentId } = await context.params
  return proxyAdminJson(
    () =>
      adminBackendRequest<{
        success: boolean
        message: string
        data: { id: number; deleted: boolean }
      }>(`/admin/corporates/${id}/documents/${documentId}`, {
        method: 'DELETE',
      }),
    'Unable to delete document.'
  )
}
