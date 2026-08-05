'use client'

import { use } from 'react'

import CorporateEditForm from '@/components/CorporateEditForm'
import CorporateReelsSection from '@/components/CorporateReelsSection'

type EditCorporatePageProps = {
  params: Promise<{ id: string }>
}

export default function EditCorporatePage({ params }: EditCorporatePageProps) {
  const { id } = use(params)

  return (
    <div className="space-y-6">
      <CorporateEditForm corporateId={id} />
      <CorporateReelsSection corporateId={id} />
    </div>
  )
}
