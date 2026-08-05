'use client'

import { use } from 'react'

import LookupMasterForm from '@/components/LookupMasterForm'
import { subCategoriesMasterConfig } from '@/lib/corporate-master-configs'

type EditPageProps = {
  params: Promise<{ id: string }>
}

export default function Page({ params }: EditPageProps) {
  const { id } = use(params)
  return <LookupMasterForm config={subCategoriesMasterConfig} mode="edit" itemId={id} />
}