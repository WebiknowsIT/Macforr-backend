'use client'

import { use } from 'react'

import LookupMasterForm from '@/components/LookupMasterForm'
import { statesMasterConfig } from '@/lib/corporate-master-configs'

type EditPageProps = {
  params: Promise<{ id: string }>
}

export default function Page({ params }: EditPageProps) {
  const { id } = use(params)
  return <LookupMasterForm config={statesMasterConfig} mode="edit" itemId={id} />
}
