import LookupMasterForm from '@/components/LookupMasterForm'
import { industriesMasterConfig } from '@/lib/corporate-master-configs'

export default function Page() {
  return <LookupMasterForm config={industriesMasterConfig} mode="create" />
}