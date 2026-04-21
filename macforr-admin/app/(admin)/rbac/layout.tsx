import Link from 'next/link'

const items = [
  { href: '/rbac', label: 'Overview' },
  { href: '/rbac/roles', label: 'Roles' },
  { href: '/rbac/permissions', label: 'Permissions' },
  { href: '/rbac/role-permissions', label: 'Role Permissions' },
  { href: '/rbac/user-overrides', label: 'User Overrides' },
  { href: '/rbac/protected', label: 'Protected Example' },
]

export default function RbacLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold text-slate-900">RBAC Admin</h1>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="rounded-md border bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {item.label}
          </Link>
        ))}
      </div>
      {children}
    </div>
  )
}
