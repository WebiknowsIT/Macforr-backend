import { createLookupMasterIdHandlers } from '@/lib/lookup-master-id-bff'

export const { GET, PUT, DELETE } = createLookupMasterIdHandlers({
  backendPath: '/admin/cities',
  getError: 'Unable to fetch city.',
  updateError: 'Unable to update city.',
  deleteError: 'Unable to delete city.',
})
