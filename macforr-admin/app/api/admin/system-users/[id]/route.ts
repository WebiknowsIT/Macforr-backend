import { NextRequest } from 'next/server'

import {
  adminBackendRequest,
  proxyAdminJson,
} from '@/lib/admin-backend'
import type {
  SystemUserDetailsResponse,
  SystemUserMutationPayload,
  SystemUserMutationResponse,
} from '@/types/system-users'

type RouteContext = {
  params: Promise<{
    id: string
  }>
}

export async function GET(_request: NextRequest, context: RouteContext) {
  return proxyAdminJson(async () => {
    const { id } = await context.params
    return adminBackendRequest<SystemUserDetailsResponse>(
      `/admin/system-users/${id}`,
      { method: 'GET' }
    )
  }, 'Unable to load user details.')
}

export async function PUT(request: Request, context: RouteContext) {
  return proxyAdminJson(async () => {
    const { id } = await context.params
    const body = (await request.json()) as SystemUserMutationPayload
    return adminBackendRequest<SystemUserMutationResponse>(
      `/admin/system-users/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(body),
      }
    )
  }, 'Unable to update user.')
}

export async function DELETE(_request: Request, context: RouteContext) {
  return proxyAdminJson(async () => {
    const { id } = await context.params
    return adminBackendRequest<SystemUserMutationResponse>(
      `/admin/system-users/${id}`,
      {
        method: 'DELETE',
      }
    )
  }, 'Unable to delete user.')
}
