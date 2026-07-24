export const protectedRoutePrefixes = [
  '/dashboard',
  '/user',
  '/corporates',
  '/investors',
  '/compliance',
  '/transactions',
  '/masters',
  '/investments',
  '/subscription',
  '/loan-management',
  '/corporate-cards',
  '/refer-earn-reports',
  '/insights',
  '/manage-announcements',
  '/service-management',
  '/support',
  '/verify-kyc',
  '/orders',
  '/notifications',
  '/settings',
  '/integrations',
  '/analytics',
  '/analytic-dashboard',
  '/audit',
]

export function isProtectedRoute(pathname: string) {
  return protectedRoutePrefixes.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  )
}
