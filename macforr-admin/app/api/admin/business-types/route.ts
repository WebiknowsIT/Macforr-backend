import { createLookupMasterListHandlers } from '@/lib/lookup-master-bff'

export const { GET, POST } = createLookupMasterListHandlers({
  backendPath: '/admin/business-types',
  listError: 'Unable to fetch business types.',
  createError: 'Unable to create business type.',
})
