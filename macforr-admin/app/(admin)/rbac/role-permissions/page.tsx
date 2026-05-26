'use client'

import { useEffect, useMemo, useState } from 'react'
import toast from 'react-hot-toast'

import {
  getRolePermissions,
  listPermissions,
  listRoles,
  saveRolePermissions,
} from '@/lib/api/rbac'
import { getPermissionKey } from '@/lib/rbac/utils'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import type { Permission, Role } from '@/types/rbac'

export default function RolePermissionsPage() {
  const [roles, setRoles] = useState<Role[]>([])
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [selectedRoleId, setSelectedRoleId] = useState('')
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    async function loadInitialData() {
      setLoading(true)
      try {
        const [roleResponse, permissionResponse] = await Promise.all([
          listRoles(),
          listPermissions(),
        ])
        setRoles(roleResponse.data)
        setPermissions(permissionResponse.data)
        if (roleResponse.data[0]) {
          setSelectedRoleId(roleResponse.data[0].id)
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Failed to load data')
      } finally {
        setLoading(false)
      }
    }
    void loadInitialData()
  }, [])

  useEffect(() => {
    if (!selectedRoleId) return

    async function loadRolePermissions() {
      try {
        const response = await getRolePermissions(selectedRoleId)
        setSelectedPermissions(response.data)
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Failed to load permissions'
        )
      }
    }
    void loadRolePermissions()
  }, [selectedRoleId])

  const keys = useMemo(
    () => permissions.map((permission) => getPermissionKey(permission)),
    [permissions]
  )

  function togglePermission(permission: string) {
    setSelectedPermissions((current) =>
      current.includes(permission)
        ? current.filter((item) => item !== permission)
        : [...current, permission]
    )
  }

  async function onSave() {
    if (!selectedRoleId) {
      toast.error('Select a role first.')
      return
    }

    setSaving(true)
    try {
      await saveRolePermissions(selectedRoleId, selectedPermissions)
      toast.success('Role permissions saved.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save changes')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded-lg border bg-white p-4">
      <h2 className="text-base font-semibold text-slate-900">Role Permissions</h2>

      {loading ? (
        <div className="mt-3 space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : (
        <>
          <label className="mt-3 block text-sm font-medium text-slate-700">
            Select role
          </label>
          <select
            value={selectedRoleId}
            onChange={(event) => setSelectedRoleId(event.target.value)}
            className="mt-1 h-10 w-full rounded-md border border-slate-200 px-3 text-sm"
          >
            {roles.map((role) => (
              <option key={role.id} value={role.id}>
                {role.name}
              </option>
            ))}
          </select>

          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {keys.map((permission) => (
              <label
                key={permission}
                className="flex items-center gap-2 rounded-md border p-2 text-sm"
              >
                <input
                  type="checkbox"
                  checked={selectedPermissions.includes(permission)}
                  onChange={() => togglePermission(permission)}
                />
                {permission}
              </label>
            ))}
          </div>

          <Button
            type="button"
            variant="primary"
            className="mt-4"
            disabled={saving}
            onClick={() => void onSave()}
          >
            {saving ? 'Saving...' : 'Save role permissions'}
          </Button>
        </>
      )}
    </div>
  )
}
