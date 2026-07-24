'use client'

import { use } from 'react'

import CorporateCardForm from '@/components/CorporateCardForm'

type EditCorporateCardPageProps = {
  params: Promise<{ id: string }>
}

export default function EditCorporateCardPage({ params }: EditCorporateCardPageProps) {
  const { id } = use(params)
  return <CorporateCardForm mode="edit" cardId={id} />
}
