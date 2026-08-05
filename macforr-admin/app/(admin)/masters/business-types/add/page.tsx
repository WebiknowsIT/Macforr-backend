import LookupMasterForm from '@/components/LookupMasterForm'
import { businessTypesMasterConfig } from '@/lib/corporate-master-configs'

export default function Page() {
  return <LookupMasterForm config={businessTypesMasterConfig} mode="create" />
}