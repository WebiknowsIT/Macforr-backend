import AdminShell from '@/components/layout/AdminShell'
import { AuthProvider } from '@/context/auth-context'
import { getAdminSessionFromCookies } from '@/lib/admin-session'

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const currentUser = await getAdminSessionFromCookies()

  return (
    <AuthProvider initialUser={currentUser}>
      <AdminShell currentUser={currentUser}>{children}</AdminShell>
    </AuthProvider>
  )
}
