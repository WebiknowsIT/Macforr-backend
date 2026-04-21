import AdminShell from '@/components/layout/AdminShell'
import { PermissionProvider } from '@/context/permission-context'
import { getAdminSessionFromCookies } from '@/lib/admin-session'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const currentUser = await getAdminSessionFromCookies()

  return (
    <PermissionProvider userId={currentUser?.id}>
      <AdminShell currentUser={currentUser}>{children}</AdminShell>
    </PermissionProvider>
  )
}
