import LookupMasterListPage from '@/components/LookupMasterListPage'
import { businessTypesMasterConfig } from '@/lib/corporate-master-configs'

export default function Page() {
  return <LookupMasterListPage config={businessTypesMasterConfig} />
}