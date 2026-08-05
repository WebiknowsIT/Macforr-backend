import { createLookupMasterListHandlers } from '@/lib/lookup-master-bff'

export const { GET, POST } = createLookupMasterListHandlers({
  backendPath: '/admin/sub-categories',
  listError: 'Unable to fetch sub categories.',
  createError: 'Unable to create sub category.',
})
