'use client'

/**
 * Backward-compatible re-export of the shared browser HTTP client.
 * Prefer importing from `@/services/admin-api/client` in new code.
 */
export {
  requestJson as apiRequest,
  ApiClientError as ApiError,
  type ApiClientOptions as ApiRequestOptions,
} from '@/services/admin-api/client'
