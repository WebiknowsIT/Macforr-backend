import LookupMasterListPage from '@/components/LookupMasterListPage'
import { citiesMasterConfig } from '@/lib/corporate-master-configs'

export default function Page() {
  return <LookupMasterListPage config={citiesMasterConfig} />
}
