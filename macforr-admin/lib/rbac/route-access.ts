import type { AdminRole } from '@/types/auth'

export const routeAccessRules: Array<{
  prefix: string
  allowedRoles: AdminRole[]
}> = [
  { prefix: '/admin', allowedRoles: ['superadmin', 'admin', 'support_manager'] },
  { prefix: '/corporate', allowedRoles: ['corporate'] },
  { prefix: '/investor', allowedRoles: ['investor'] },
]
