import { createLookupMasterIdHandlers } from '@/lib/lookup-master-id-bff'

export const { GET, PUT, DELETE } = createLookupMasterIdHandlers({
  backendPath: '/admin/states',
  getError: 'Unable to fetch state.',
  updateError: 'Unable to update state.',
  deleteError: 'Unable to delete state.',
})
