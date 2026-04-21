'use client'

import Link from 'next/link'

import { PermissionGuard } from '@/components/guards/PermissionGuard'
import { Button } from '@/components/ui/button'

export default function RbacOverviewPage() {
  return (
    <div className="space-y-6">
      <div className="rounded-lg border bg-white p-5">
        <h2 className="text-lg font-semibold text-slate-900">PermissionGuard example</h2>
        <p className="mt-1 text-sm text-slate-600">
          The Create Client button only renders for users with the
          <span className="font-semibold"> create_client </span>
          permission.
        </p>
        <div className="mt-4">
          <PermissionGuard permission="create_client" hideWhenUnauthorized>
            <Button variant="fill">Create Client</Button>
          </PermissionGuard>
        </div>
      </div>

      <div className="rounded-lg border bg-white p-5">
        <h2 className="text-lg font-semibold text-slate-900">Protected route example</h2>
        <p className="mt-1 text-sm text-slate-600">
          Visit a server-guarded page using `requirePermissionOrRedirect`.
        </p>
        <Link
          href="/rbac/protected"
          className="mt-4 inline-block text-sm font-medium text-blue-600 hover:text-blue-700"
        >
          Open protected page
        </Link>
      </div>
    </div>
  )
}
