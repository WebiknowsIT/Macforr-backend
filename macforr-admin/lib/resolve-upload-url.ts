import { getClientApiBaseUrl } from '@/lib/api-config'

/**
 * Resolve a stored upload path or absolute URL for <img src>.
 * Handles:
 * - `/uploads/...` relative paths
 * - legacy absolute URLs (localhost or production)
 * - empty / null
 */
export function resolveUploadUrl(url?: string | null): string {
  if (!url) return ''

  const trimmed = url.trim()
  if (!trimmed) return ''

  // Already absolute http(s)
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      const parsed = new URL(trimmed)
      // Rewrite absolute /uploads URLs onto current API origin (fixes localhost→server)
      if (parsed.pathname.startsWith('/uploads/')) {
        return `${getApiOrigin()}${parsed.pathname}`
      }
      return trimmed
    } catch {
      return trimmed
    }
  }

  if (trimmed.startsWith('/uploads/')) {
    return `${getApiOrigin()}${trimmed}`
  }

  if (trimmed.startsWith('uploads/')) {
    return `${getApiOrigin()}/${trimmed}`
  }

  return trimmed
}

function getApiOrigin(): string {
  try {
    const apiBase = getClientApiBaseUrl() // e.g. http://host:5000/api
    return apiBase.replace(/\/api\/?$/, '')
  } catch {
    // Fallback for SSR edge cases — relative path still better than broken localhost
    return ''
  }
}
