import { createLookupMasterIdHandlers } from '@/lib/lookup-master-id-bff'

export const { GET, PUT, DELETE } = createLookupMasterIdHandlers({
  backendPath: '/admin/categories',
  getError: 'Unable to fetch category.',
  updateError: 'Unable to update category.',
  deleteError: 'Unable to delete category.',
})
