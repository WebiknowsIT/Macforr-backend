import LookupMasterForm from '@/components/LookupMasterForm'
import { subcategoriesMasterConfig } from '@/lib/corporate-master-configs'

export default function Page() {
  return <LookupMasterForm config={subcategoriesMasterConfig} mode="create" />
}
