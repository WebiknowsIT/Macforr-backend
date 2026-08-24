import { createLookupMasterIdHandlers } from '@/lib/lookup-master-id-bff'

export const { GET, PUT, DELETE } = createLookupMasterIdHandlers({
  backendPath: '/admin/subcategories',
  getError: 'Unable to fetch subcategory.',
  updateError: 'Unable to update subcategory.',
  deleteError: 'Unable to delete subcategory.',
})
