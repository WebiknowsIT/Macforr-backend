import LookupMasterListPage from '@/components/LookupMasterListPage'
import { subcategoriesMasterConfig } from '@/lib/corporate-master-configs'

export default function Page() {
  return <LookupMasterListPage config={subcategoriesMasterConfig} />
}
