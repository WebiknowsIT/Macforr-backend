'use client'

import { use } from 'react'

import CorporateEditForm from '@/components/CorporateEditForm'

type EditCorporatePageProps = {
  params: Promise<{ id: string }>
}

export default function EditCorporatePage({ params }: EditCorporatePageProps) {
  const { id } = use(params)

  return <CorporateEditForm corporateId={id} />
}
