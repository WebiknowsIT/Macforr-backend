import { createLookupMasterIdHandlers } from '@/lib/lookup-master-id-bff'

export const { GET, PUT, DELETE } = createLookupMasterIdHandlers({
  backendPath: '/admin/business-types',
  getError: 'Unable to fetch business type.',
  updateError: 'Unable to update business type.',
  deleteError: 'Unable to delete business type.',
})
