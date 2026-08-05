import LookupMasterListPage from '@/components/LookupMasterListPage'
import { industriesMasterConfig } from '@/lib/corporate-master-configs'

export default function Page() {
  return <LookupMasterListPage config={industriesMasterConfig} />
}