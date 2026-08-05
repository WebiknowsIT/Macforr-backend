import { createLookupMasterListHandlers } from '@/lib/lookup-master-bff'

export const { GET, POST } = createLookupMasterListHandlers({
  backendPath: '/admin/coverages',
  listError: 'Unable to fetch coverages.',
  createError: 'Unable to create coverage.',
})
