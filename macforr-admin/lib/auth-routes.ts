export const protectedRoutePrefixes = [
  '/dashboard',
  '/user',
  '/corporates',
  '/investors',
  '/compliance',
  '/transactions',
  '/investments',
  '/subscription',
  '/loan-management',
  '/refer-earn-reports',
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
