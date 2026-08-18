/**
 * Resolve a stored upload path or absolute URL for <img src>.
 *
 * Live LiteSpeed only proxies `/api` → Express (not `/uploads`).
 * So browser URLs must use `/api/uploads/...`.
 */
export function resolveUploadUrl(url?: string | null): string {
  if (!url) return ''

  const trimmed = url.trim()
  if (!trimmed) return ''

  const uploadsPath = extractUploadsPath(trimmed)
  if (uploadsPath) {
    // /uploads/loans/x.jpg → /api/uploads/loans/x.jpg
    if (uploadsPath.startsWith('/api/uploads/')) {
      return uploadsPath
    }
    return uploadsPath.replace(/^\/uploads\//, '/api/uploads/')
  }

  return trimmed
}

function extractUploadsPath(value: string): string | null {
  if (value.startsWith('/api/uploads/')) {
    return value.split('?')[0].split('#')[0]
  }

  if (value.startsWith('/uploads/')) {
    return value.split('?')[0].split('#')[0]
  }

  if (value.startsWith('uploads/')) {
    return `/${value.split('?')[0].split('#')[0]}`
  }

  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value)
      if (
        parsed.pathname.startsWith('/api/uploads/') ||
        parsed.pathname.startsWith('/uploads/')
      ) {
        return parsed.pathname
      }
    } catch {
      return null
    }
  }

  return null
}
