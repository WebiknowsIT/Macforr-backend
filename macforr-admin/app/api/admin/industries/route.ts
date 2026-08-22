import { createLookupMasterListHandlers } from '@/lib/lookup-master-bff'

export const { GET, POST } = createLookupMasterListHandlers({
  backendPath: '/admin/categories',
  listError: 'Unable to fetch industries.',
  createError: 'Unable to create industry.',
})
