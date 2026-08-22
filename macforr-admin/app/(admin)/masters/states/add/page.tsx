import LookupMasterForm from '@/components/LookupMasterForm'
import { statesMasterConfig } from '@/lib/corporate-master-configs'

export default function Page() {
  return <LookupMasterForm config={statesMasterConfig} mode="create" />
}
