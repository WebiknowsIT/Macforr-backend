import LookupMasterForm from '@/components/LookupMasterForm'
import { coveragesMasterConfig } from '@/lib/corporate-master-configs'

export default function Page() {
  return <LookupMasterForm config={coveragesMasterConfig} mode="create" />
}