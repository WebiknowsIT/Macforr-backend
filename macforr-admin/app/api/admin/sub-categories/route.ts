import { createLookupMasterListHandlers } from '@/lib/lookup-master-bff'

export const { GET, POST } = createLookupMasterListHandlers({
  backendPath: '/admin/subcategories',
  listError: 'Unable to fetch sub categories.',
  createError: 'Unable to create sub category.',
})
