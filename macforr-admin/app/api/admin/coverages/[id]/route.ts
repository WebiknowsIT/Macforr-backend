import { createLookupMasterIdHandlers } from '@/lib/lookup-master-id-bff'

export const { GET, PUT, DELETE } = createLookupMasterIdHandlers({
  backendPath: '/admin/coverages',
  getError: 'Unable to fetch coverage.',
  updateError: 'Unable to update coverage.',
  deleteError: 'Unable to delete coverage.',
})
