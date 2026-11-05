export type NavItem = {
  id?: string
  path?: string
  label: string
}

const routeTitleRules: Array<{ match: (pathname: string) => boolean; title: string }> = [
  { match: (pathname) => pathname === '/dashboard', title: 'Dashboard' },
  { match: (pathname) => pathname.startsWith('/user'), title: 'Users' },
  { match: (pathname) => pathname.startsWith('/corporates/import'), title: 'Bulk Import Corporates' },
  { match: (pathname) => pathname.startsWith('/corporates'), title: 'Corporates' },
  { match: (pathname) => pathname.startsWith('/investors'), title: 'Investors' },
  { match: (pathname) => pathname.startsWith('/compliance/approve-companies'), title: 'Approve Corporate' },
  { match: (pathname) => pathname.startsWith('/compliance/kyc'), title: 'KYC Management' },
  { match: (pathname) => pathname.startsWith('/compliance/audit'), title: 'Audit Logs' },
  { match: (pathname) => pathname.startsWith('/analytics'), title: 'Analytics' },
  { match: (pathname) => pathname.startsWith('/analytic-dashboard'), title: 'Analytics Dashboard' },
  { match: (pathname) => pathname.startsWith('/transactions'), title: 'Transactions' },
  { match: (pathname) => pathname.startsWith('/masters/sectors'), title: 'Sectors' },
  { match: (pathname) => pathname.startsWith('/masters/companies'), title: 'Companies' },
  { match: (pathname) => pathname.startsWith('/masters/unlisted-shares'), title: 'Shares' },
  { match: (pathname) => pathname.startsWith('/masters/categories') || pathname.startsWith('/masters/industries'), title: 'Industry Categories' },
  { match: (pathname) => pathname.startsWith('/masters/subcategories') || pathname.startsWith('/masters/sub-categories'), title: 'Sub Industry Categories' },
  { match: (pathname) => pathname.startsWith('/masters/business-types'), title: 'Business Types' },
  { match: (pathname) => pathname.startsWith('/masters/states'), title: 'States' },
  { match: (pathname) => pathname.startsWith('/masters/cities'), title: 'Cities' },
  { match: (pathname) => pathname.startsWith('/masters/cities') || pathname.startsWith('/masters/coverages'), title: 'Cities' },
  { match: (pathname) => pathname.startsWith('/masters'), title: 'Unlisted Master' },
  { match: (pathname) => pathname.startsWith('/investments'), title: 'Investments' },
  { match: (pathname) => pathname.startsWith('/subscription'), title: 'Subscription' },
  { match: (pathname) => pathname.startsWith('/loan-management/applications'), title: 'Loan Applications' },
  { match: (pathname) => pathname.startsWith('/loan-management'), title: 'Loan Management' },
  { match: (pathname) => pathname.startsWith('/corporate-cards/applications'), title: 'Card Applications' },
  { match: (pathname) => pathname.startsWith('/corporate-cards'), title: 'Corporate Cards' },
  { match: (pathname) => pathname.startsWith('/refer-earn-reports'), title: 'Refer & Earn Reports' },
  { match: (pathname) => pathname.startsWith('/insights'), title: 'Insights' },
  { match: (pathname) => pathname.startsWith('/manage-announcements'), title: 'Manage Announcement' },
  { match: (pathname) => pathname.startsWith('/service-management'), title: 'Service Management' },
  { match: (pathname) => pathname.startsWith('/support'), title: 'Support' },
  { match: (pathname) => pathname.startsWith('/verify-kyc'), title: 'Verify KYC' },
  { match: (pathname) => pathname.startsWith('/orders'), title: 'Orders' },
  { match: (pathname) => pathname.startsWith('/notifications'), title: 'Notifications' },
  { match: (pathname) => pathname.startsWith('/settings/roles-permissions'), title: 'Roles & Permissions' },
  { match: (pathname) => pathname.startsWith('/settings/limits'), title: 'Limits' },
  { match: (pathname) => pathname.startsWith('/settings/api-keys'), title: 'API Keys' },
  { match: (pathname) => pathname.startsWith('/settings/platform-fees'), title: 'Platform Fees' },
  { match: (pathname) => pathname.startsWith('/settings/dlt-sms'), title: 'DLT SMS' },
  { match: (pathname) => pathname.startsWith('/integrations/api-configs'), title: 'API Configurations' },
  { match: (pathname) => pathname.startsWith('/integrations/error-logs'), title: 'Error Logs' },
  { match: (pathname) => pathname.startsWith('/integrations/sync-logs'), title: 'Sync Logs' },
];

export function getRouteTitle(pathname: string) {
  const matchedRule = routeTitleRules.find((rule) => rule.match(pathname));
  return matchedRule?.title ?? 'Admin Panel';
}

/**
 * Marks a nav item active only if it is the best (longest) matching path.
 * Prevents both `/loan-management` and `/loan-management/applications`
 * from appearing active on the applications page (same for corporate-cards, etc.).
 */
export function isRouteActive(
  pathname: string,
  itemPath: string,
  siblingPaths: string[] = []
) {
  if (itemPath === '/dashboard') {
    return pathname === itemPath
  }

  const matches =
    pathname === itemPath || pathname.startsWith(`${itemPath}/`)

  if (!matches) return false

  const candidates = siblingPaths.length
    ? siblingPaths
    : [itemPath]

  const matching = candidates.filter(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  )

  if (!matching.length) return true

  const bestMatch = matching.reduce((best, path) =>
    path.length > best.length ? path : best
  )

  return bestMatch === itemPath
}

export function hasActiveChild(
  pathname: string,
  items: Array<{ path?: string }>
) {
  const siblingPaths = items
    .map((item) => item.path)
    .filter((path): path is string => typeof path === 'string')

  return siblingPaths.some((path) => isRouteActive(pathname, path, siblingPaths))
}
