import { createLookupMasterIdHandlers } from '@/lib/lookup-master-id-bff'

export const { GET, PUT, DELETE } = createLookupMasterIdHandlers({
  backendPath: '/admin/industries',
  getError: 'Unable to fetch industry.',
  updateError: 'Unable to update industry.',
  deleteError: 'Unable to delete industry.',
})
