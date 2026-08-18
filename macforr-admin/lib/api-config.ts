/**
 * Central API base URL resolution for the admin app.
 *
 * Server-side (Route Handlers, lib/auth, admin-backend): use AUTH_API_BASE_URL.
 * Client-side absolute URLs (if ever needed): use NEXT_PUBLIC_API_BASE_URL.
 *
 * Browser → Next BFF calls continue to use relative paths (`/api/...`).
 * Local and production use the same code; only env values differ.
 */

function normalizeBaseUrl(url: string) {
  return url.replace(/\/$/, '')
}

/**
 * Express API base for server-side requests (Next → Express).
 * Prefer AUTH_API_BASE_URL. Falls back to public env vars for compatibility.
 */
export function getServerApiBaseUrl(): string {
  const base =
    process.env.AUTH_API_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_URL?.trim()

  if (!base) {
    throw new Error(
      'Missing AUTH_API_BASE_URL. Set it to your Express API base (e.g. http://localhost:5000/api).'
    )
  }

  return normalizeBaseUrl(base)
}

/**
 * Public API base for client-side absolute URLs.
 * Prefer NEXT_PUBLIC_API_BASE_URL.
 */
export function getClientApiBaseUrl(): string {
  const base =
    process.env.NEXT_PUBLIC_API_BASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_API_URL?.trim() ||
    process.env.AUTH_API_BASE_URL?.trim()

  if (!base) {
    throw new Error(
      'Missing NEXT_PUBLIC_API_BASE_URL. Set it to your Express API base (e.g. http://localhost:5000/api).'
    )
  }

  return normalizeBaseUrl(base)
}

/** API origin without `/api` suffix (for `/uploads/...` static files). */
export function getClientApiOrigin(): string {
  return getClientApiBaseUrl().replace(/\/api\/?$/, '')
}
