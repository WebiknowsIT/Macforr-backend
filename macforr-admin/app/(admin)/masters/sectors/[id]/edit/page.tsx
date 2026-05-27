'use client'

import { use } from 'react'

import SectorForm from '@/components/SectorForm'

type EditSectorPageProps = {
  params: Promise<{ id: string }>
}

export default function EditSectorPage({ params }: EditSectorPageProps) {
  const { id } = use(params)
  return <SectorForm mode="edit" sectorId={id} />
}
