import AdminShell from '@/components/layout/AdminShell'
import { getAdminSessionFromCookies } from '@/lib/admin-session'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const currentUser = await getAdminSessionFromCookies()

  return (
    <AdminShell currentUser={currentUser}>{children}</AdminShell>
  )
}
