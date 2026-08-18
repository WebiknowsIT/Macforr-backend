/**
 * Resolve a stored upload path or absolute URL for <img src>.
 *
 * Live LiteSpeed serves admin /api/* via Next. Express files are at :5000/uploads.
 * Browser must use `/api/uploads/...` so Next BFF can proxy to Express.
 */
export function resolveUploadUrl(url?: string | null): string {
  if (!url) return ''

  const trimmed = url.trim()
  if (!trimmed) return ''

  const uploadsPath = extractUploadsPath(trimmed)
  if (uploadsPath) {
    if (uploadsPath.startsWith('/api/uploads/')) {
      return uploadsPath
    }
    return uploadsPath.replace(/^\/uploads\//, '/api/uploads/')
  }

  // Bare filename from bad/legacy DB values → assume loan logo folder
  if (/^[\w.-]+\.(jpe?g|png|webp)$/i.test(trimmed)) {
    return `/api/uploads/loans/${trimmed}`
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
      // Absolute URL that is only a filename path segment
      const base = parsed.pathname.split('/').pop() || ''
      if (/^[\w.-]+\.(jpe?g|png|webp)$/i.test(base) && !parsed.pathname.includes('/uploads/')) {
        return `/uploads/loans/${base}`
      }
    } catch {
      return null
    }
  }

  return null
}
