import { createLookupMasterListHandlers } from '@/lib/lookup-master-bff'

export const { GET, POST } = createLookupMasterListHandlers({
  backendPath: '/admin/subcategories',
  listError: 'Unable to fetch subcategories.',
  createError: 'Unable to create subcategory.',
})
