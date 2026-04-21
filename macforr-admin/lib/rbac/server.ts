import { redirect } from 'next/navigation'

import { adminBackendRequest } from '@/lib/admin-backend'
import { getAdminSessionFromCookies } from '@/lib/admin-session'

type PermissionsResponse = {
  success: boolean
  message: string
  data: string[]
}

export async function requirePermissionOrRedirect(
  permission: string,
  redirectTo = '/dashboard'
) {
  const user = await getAdminSessionFromCookies()
  if (!user?.id) {
    redirect('/login')
  }

  const response = await adminBackendRequest<PermissionsResponse>(
    `/users/${user.id}/permissions`,
    {
      method: 'GET',
    }
  )

  if (!response.data.includes(permission)) {
    redirect(redirectTo)
  }
}
