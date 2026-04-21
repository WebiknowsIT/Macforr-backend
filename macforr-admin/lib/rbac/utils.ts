import type { Permission } from '@/types/rbac'

export function getPermissionKey(permission: Permission | string) {
  if (typeof permission === 'string') {
    return permission
  }

  return permission.key || permission.code || permission.name
}

export function normalizePermissionKeys(permissions: Array<Permission | string>) {
  return permissions.map(getPermissionKey).filter(Boolean)
}
