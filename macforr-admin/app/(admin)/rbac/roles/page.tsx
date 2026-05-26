'use client'

import { FormEvent, useEffect, useState } from 'react'
import toast from 'react-hot-toast'

import { createRole, listRoles, updateRole } from '@/lib/api/rbac'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import type { Role } from '@/types/rbac'

export default function RolesPage() {
  const [roles, setRoles] = useState<Role[]>([])
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')

  async function loadRoles() {
    setLoading(true)
    try {
      const response = await listRoles()
      setRoles(response.data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load roles')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadRoles()
  }, [])

  async function onCreateRole(event: FormEvent) {
    event.preventDefault()
    const value = name.trim()
    if (!value) {
      toast.error('Role name is required.')
      return
    }
    if (roles.some((role) => role.name.toLowerCase() === value.toLowerCase())) {
      toast.error('Role name already exists.')
      return
    }

    setSubmitting(true)
    try {
      const response = await createRole(value)
      setRoles((current) => [...current, response.data])
      setName('')
      toast.success('Role created successfully.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to create role')
    } finally {
      setSubmitting(false)
    }
  }

  async function onSaveRole(roleId: string) {
    const value = editingName.trim()
    if (!value) {
      toast.error('Role name is required.')
      return
    }
    if (
      roles.some(
        (role) =>
          role.id !== roleId && role.name.toLowerCase() === value.toLowerCase()
      )
    ) {
      toast.error('Role name already exists.')
      return
    }

    setSubmitting(true)
    try {
      const response = await updateRole(roleId, value)
      setRoles((current) =>
        current.map((role) => (role.id === roleId ? response.data : role))
      )
      setEditingId(null)
      setEditingName('')
      toast.success('Role updated successfully.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to update role')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={onCreateRole} className="rounded-lg border bg-white p-4">
        <h2 className="text-base font-semibold text-slate-900">Create Role</h2>
        <div className="mt-3 flex gap-3">
          <Input
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Role name"
            required
          />
          <Button type="submit" variant="primary" disabled={submitting}>
            {submitting ? 'Saving...' : 'Create'}
          </Button>
        </div>
      </form>

      <div className="rounded-lg border bg-white p-4">
        <h2 className="text-base font-semibold text-slate-900">Roles</h2>
        {loading ? (
          <div className="mt-3 space-y-2">
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        ) : (
          <div className="mt-3 space-y-2">
            {roles.map((role) => {
              const isEditing = editingId === role.id
              return (
                <div
                  key={role.id}
                  className="flex items-center gap-3 rounded-md border p-2"
                >
                  {isEditing ? (
                    <Input
                      value={editingName}
                      onChange={(event) => setEditingName(event.target.value)}
                      className="h-10"
                    />
                  ) : (
                    <p className="flex-1 text-sm text-slate-800">{role.name}</p>
                  )}
                  {isEditing ? (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="primary"
                        disabled={submitting}
                        onClick={() => void onSaveRole(role.id)}
                      >
                        Save
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={submitting}
                        onClick={() => {
                          setEditingId(null)
                          setEditingName('')
                        }}
                      >
                        Cancel
                      </Button>
                    </>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingId(role.id)
                        setEditingName(role.name)
                      }}
                    >
                      Edit
                    </Button>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
