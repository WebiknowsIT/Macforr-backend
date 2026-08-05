import LookupMasterListPage from '@/components/LookupMasterListPage'
import { coveragesMasterConfig } from '@/lib/corporate-master-configs'

export default function Page() {
  return <LookupMasterListPage config={coveragesMasterConfig} />
}