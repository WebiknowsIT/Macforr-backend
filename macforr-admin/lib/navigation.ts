export type NavItem = {
  id?: string
  path?: string
  label: string
}

const routeTitleRules: Array<{ match: (pathname: string) => boolean; title: string }> = [
  { match: (pathname) => pathname === '/dashboard', title: 'Dashboard' },
  { match: (pathname) => pathname.startsWith('/user'), title: 'Users' },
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
  { match: (pathname) => pathname.startsWith('/masters/industries'), title: 'Industries' },
  { match: (pathname) => pathname.startsWith('/masters/sub-categories'), title: 'Sub Categories' },
  { match: (pathname) => pathname.startsWith('/masters/business-types'), title: 'Business Types' },
  { match: (pathname) => pathname.startsWith('/masters/coverages'), title: 'Coverages' },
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

export function isRouteActive(pathname: string, itemPath: string) {
  if (itemPath === '/dashboard') {
    return pathname === itemPath;
  }

  return pathname === itemPath || pathname.startsWith(`${itemPath}/`);
}

export function hasActiveChild(
  pathname: string,
  items: Array<{ path?: string }>
) {
  return items.some(
    (item) => typeof item.path === 'string' && isRouteActive(pathname, item.path)
  )
}
