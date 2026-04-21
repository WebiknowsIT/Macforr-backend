'use client'

import { FormEvent, useState } from 'react'
import toast from 'react-hot-toast'

import { getUserPermissions, saveUserOverrides } from '@/lib/api/rbac'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import type { UserOverride, UserOverrideEffect } from '@/types/rbac'

export default function UserOverridesPage() {
  const [userId, setUserId] = useState('')
  const [permission, setPermission] = useState('')
  const [effect, setEffect] = useState<UserOverrideEffect>('allow')
  const [overrides, setOverrides] = useState<UserOverride[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  async function loadOverrides(event: FormEvent) {
    event.preventDefault()
    const normalized = userId.trim()
    if (!normalized) {
      toast.error('User ID is required.')
      return
    }

    setLoading(true)
    try {
      const response = await getUserPermissions(normalized)
      const data = response.data
      const mapped = Array.isArray(data) && typeof data[0] === 'string'
        ? (data as string[]).map((item) => ({ permission: item, effect: 'allow' as const }))
        : (data as UserOverride[])
      setOverrides(mapped)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Failed to load overrides')
    } finally {
      setLoading(false)
    }
  }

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
        <Input
          placeholder="Permission key"
          value={permission}
          onChange={(event) => setPermission(event.target.value)}
          className="max-w-sm"
        />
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
        variant="fill"
        className="mt-4"
        onClick={() => void onSave()}
        disabled={saving}
      >
        {saving ? 'Saving...' : 'Save user overrides'}
      </Button>
    </div>
  )
}
