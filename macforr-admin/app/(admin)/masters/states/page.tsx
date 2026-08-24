import LookupMasterListPage from '@/components/LookupMasterListPage'
import { statesMasterConfig } from '@/lib/corporate-master-configs'

export default function Page() {
  return <LookupMasterListPage config={statesMasterConfig} />
}
