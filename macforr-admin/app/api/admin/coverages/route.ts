import { createLookupMasterListHandlers } from '@/lib/lookup-master-bff'

export const { GET, POST } = createLookupMasterListHandlers({
  backendPath: '/admin/cities',
  listError: 'Unable to fetch cities.',
  createError: 'Unable to create city.',
})
