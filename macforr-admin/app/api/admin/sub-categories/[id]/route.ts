import { createLookupMasterIdHandlers } from '@/lib/lookup-master-id-bff'

export const { GET, PUT, DELETE } = createLookupMasterIdHandlers({
  backendPath: '/admin/sub-categories',
  getError: 'Unable to fetch sub category.',
  updateError: 'Unable to update sub category.',
  deleteError: 'Unable to delete sub category.',
})
