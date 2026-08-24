import LookupMasterListPage from '@/components/LookupMasterListPage'
import { categoriesMasterConfig } from '@/lib/corporate-master-configs'

export default function Page() {
  return <LookupMasterListPage config={categoriesMasterConfig} />
}
