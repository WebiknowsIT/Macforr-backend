import LookupMasterForm from '@/components/LookupMasterForm'
import { citiesMasterConfig } from '@/lib/corporate-master-configs'

export default function Page() {
  return <LookupMasterForm config={citiesMasterConfig} mode="create" />
}
