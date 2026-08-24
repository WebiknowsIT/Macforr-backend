import LookupMasterForm from '@/components/LookupMasterForm'
import { categoriesMasterConfig } from '@/lib/corporate-master-configs'

export default function Page() {
  return <LookupMasterForm config={categoriesMasterConfig} mode="create" />
}
