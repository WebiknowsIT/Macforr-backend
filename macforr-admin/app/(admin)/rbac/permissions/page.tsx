'use client'

import { FormEvent, useEffect, useState } from 'react'
import toast from 'react-hot-toast'

import { createPermission, listPermissions } from '@/lib/api/rbac'
import { getPermissionKey } from '@/lib/rbac/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import type { Permission } from '@/types/rbac'

export default function PermissionsPage() {
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  useEffect(() => {
    async function loadPermissions() {
      setLoading(true)
      try {
        const response = await listPermissions()
        setPermissions(response.data)
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Failed to load permissions'
        )
      } finally {
        setLoading(false)
      }
    }

    void loadPermissions()
  }, [])

  async function onCreatePermission(event: FormEvent) {
    event.preventDefault()
    const value = name.trim()
    if (!value) {
      toast.error('Permission name is required.')
      return
    }

    const exists = permissions.some(
      (permission) =>
        getPermissionKey(permission).toLowerCase() === value.toLowerCase()
    )
    if (exists) {
      toast.error('Permission already exists.')
      return
    }

    setSubmitting(true)
    try {
      const response = await createPermission({ name: value, description })
      setPermissions((current) => [...current, response.data])
      setName('')
      setDescription('')
      toast.success('Permission created successfully.')
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Failed to create permission'
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onCreatePermission} className="rounded-lg border bg-white p-4">
        <h2 className="text-base font-semibold text-slate-900">Create Permission</h2>
        <div className="mt-3 space-y-3">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Permission key (example: create_client)"
            required
          />
          <Input
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Description (optional)"
          />
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? 'Saving...' : 'Create'}
          </Button>
        </div>
      </form>

      <div className="rounded-lg border bg-white p-4">
        <h2 className="text-base font-semibold text-slate-900">Permissions</h2>
        {loading ? (
          <div className="mt-3 space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            {permissions.map((permission) => (
              <div key={permission.id} className="rounded-md border p-2">
                <p className="text-sm font-medium text-slate-800">
                  {getPermissionKey(permission)}
                </p>
                {permission.description ? (
                  <p className="text-xs text-slate-600">{permission.description}</p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
