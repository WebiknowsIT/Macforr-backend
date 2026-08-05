import LookupMasterListPage from '@/components/LookupMasterListPage'
import { subCategoriesMasterConfig } from '@/lib/corporate-master-configs'

export default function Page() {
  return <LookupMasterListPage config={subCategoriesMasterConfig} />
}