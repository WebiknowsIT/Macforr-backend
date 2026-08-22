import { createLookupMasterListHandlers } from '@/lib/lookup-master-bff'

export const { GET, POST } = createLookupMasterListHandlers({
  backendPath: '/admin/states',
  listError: 'Unable to fetch states.',
  createError: 'Unable to create state.',
})
