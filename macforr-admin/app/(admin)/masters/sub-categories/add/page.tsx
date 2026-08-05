import LookupMasterForm from '@/components/LookupMasterForm'
import { subCategoriesMasterConfig } from '@/lib/corporate-master-configs'

export default function Page() {
  return <LookupMasterForm config={subCategoriesMasterConfig} mode="create" />
}