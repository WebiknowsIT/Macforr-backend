'use client'

import { FormEvent, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import toast from 'react-hot-toast'

import {
  getUserPermissions,
  listPermissions,
  saveUserOverrides,
} from '@/lib/api/rbac'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { getPermissionKey } from '@/lib/rbac/utils'
import type { Permission, UserOverride, UserOverrideEffect } from '@/types/rbac'

function isUserOverride(value: unknown): value is UserOverride {
  if (!value || typeof value !== 'object') return false
  const item = value as { permission?: unknown; effect?: unknown }
  return (
    typeof item.permission === 'string' &&
    (item.effect === 'allow' || item.effect === 'deny')
  )
}

function normalizeOverrides(data: unknown): UserOverride[] {
  if (!Array.isArray(data) || data.length === 0) {
    return []
  }

  if (data.every((item): item is string => typeof item === 'string')) {
    return data.map((permission) => ({
      permission,
      effect: 'allow' as const,
    }))
  }

  return data.filter(isUserOverride)
}

export default function UserOverridesPage() {
  const searchParams = useSearchParams()
  const [userId, setUserId] = useState('')
  const [permission, setPermission] = useState('')
  const [effect, setEffect] = useState<UserOverrideEffect>('allow')
  const [overrides, setOverrides] = useState<UserOverride[]>([])
  const [permissions, setPermissions] = useState<Permission[]>([])
  const [loading, setLoading] = useState(false)
  const [permissionsLoading, setPermissionsLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  async function loadOverridesByUserId(value: string) {
    const normalized = value.trim()
    if (!normalized) {
      toast.error('User ID is required.')
      return
    }

    setLoading(true)
    try {
      const response = await getUserPermissions(normalized)
      setOverrides(normalizeOverrides(response.data))
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Failed to load overrides'
      )
    } finally {
      setLoading(false)
    }
  }

  async function loadOverrides(event: FormEvent) {
    event.preventDefault()
    await loadOverridesByUserId(userId)
  }

  useEffect(() => {
    async function loadPermissionsCatalog() {
      setPermissionsLoading(true)
      try {
        const response = await listPermissions()
        setPermissions(response.data)
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : 'Failed to load permission catalog'
        )
      } finally {
        setPermissionsLoading(false)
      }
    }

    void loadPermissionsCatalog()
  }, [])

  useEffect(() => {
    const userIdFromQuery = searchParams.get('userId')
    if (!userIdFromQuery) {
      return
    }

    setUserId(userIdFromQuery)
    void loadOverridesByUserId(userIdFromQuery)
  }, [searchParams])

  function addOverride() {
    const key = permission.trim()
    if (!key) {
      toast.error('Permission is required.')
      return
    }
    if (overrides.some((item) => item.permission === key)) {
      toast.error('Override already exists.')
      return
    }
    setOverrides((current) => [...current, { permission: key, effect }])
    setPermission('')
  }

  function removeOverride(permissionKey: string) {
    setOverrides((current) =>
      current.filter((item) => item.permission !== permissionKey)
    )
  }

  async function onSave() {
    const normalized = userId.trim()
    if (!normalized) {
      toast.error('User ID is required.')
      return
    }

    setSaving(true)
    try {
      await saveUserOverrides(normalized, overrides)
      toast.success('User overrides saved.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to save overrides')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="rounded-lg border bg-white p-4">
      <h2 className="text-base font-semibold text-slate-900">User Overrides</h2>
      <form onSubmit={loadOverrides} className="mt-3 flex gap-3">
        <Input
          placeholder="User ID"
          value={userId}
          onChange={(event) => setUserId(event.target.value)}
          required
        />
        <Button type="submit" variant="outline" disabled={loading}>
          {loading ? 'Loading...' : 'Load'}
        </Button>
      </form>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <div className="w-full max-w-sm">
          {permissionsLoading ? (
            <Skeleton className="h-10 w-full" />
          ) : (
            <select
              value={permission}
              onChange={(event) => setPermission(event.target.value)}
              className="h-10 w-full rounded-md border border-slate-200 px-3 text-sm"
            >
              <option value="">Select permission</option>
              {permissions.map((item) => {
                const key = getPermissionKey(item)
                return (
                  <option key={item.id} value={key}>
                    {key}
                  </option>
                )
              })}
            </select>
          )}
        </div>
        <select
          value={effect}
          onChange={(event) => setEffect(event.target.value as UserOverrideEffect)}
          className="h-10 rounded-md border border-slate-200 px-3 text-sm"
        >
          <option value="allow">Allow</option>
          <option value="deny">Deny</option>
        </select>
        <Button type="button" variant="outline" onClick={addOverride}>
          Add override
        </Button>
      </div>

      {loading ? (
        <div className="mt-3 space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : (
        <div className="mt-4 space-y-2">
          {overrides.map((item) => (
            <div
              key={item.permission}
              className="flex items-center justify-between rounded-md border p-2 text-sm"
            >
              <span>
                {item.permission} -{' '}
                <span className="font-medium uppercase">{item.effect}</span>
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => removeOverride(item.permission)}
              >
                Remove
              </Button>
            </div>
          ))}
        </div>
      )}

      <Button
        type="button"
        variant="primary"
        className="mt-4"
        onClick={() => void onSave()}
        disabled={saving}
      >
        {saving ? 'Saving...' : 'Save user overrides'}
      </Button>
    </div>
  )
}
