import { requirePermissionOrRedirect } from '@/lib/rbac/server'

export default async function ProtectedRbacPage() {
  await requirePermissionOrRedirect('manage_rbac_settings')

  return (
    <div className="rounded-lg border bg-white p-6">
      <h2 className="text-lg font-semibold text-slate-900">Protected RBAC Page</h2>
      <p className="mt-2 text-sm text-slate-600">
        This page is guarded server-side. Users without
        <span className="font-semibold"> manage_rbac_settings </span>
        are redirected before render.
      </p>
    </div>
  )
}
import { requirePermissionOrRedirect } from '@/lib/rbac/server'

export default async function ProtectedRbacPage() {
  await requirePermissionOrRedirect('manage_rbac_settings')

  return (
    <div className="rounded-lg border bg-white p-6">
      <h2 className="text-lg font-semibold text-slate-900">
        Protected RBAC Page
      </h2>
      <p className="mt-2 text-sm text-slate-600">
        This page is guarded server-side. Users without
        <span className="font-semibold"> manage_rbac_settings </span>
        are redirected before render.
      </p>
    </div>
  )
}
