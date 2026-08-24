import { createLookupMasterListHandlers } from '@/lib/lookup-master-bff'

export const { GET, POST } = createLookupMasterListHandlers({
  backendPath: '/admin/categories',
  listError: 'Unable to fetch categories.',
  createError: 'Unable to create category.',
})
