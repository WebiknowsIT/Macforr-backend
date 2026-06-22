'use client'

import { use } from 'react'

import UnlistedShareForm from '@/components/UnlistedShareForm'

type EditUnlistedSharePageProps = {
  params: Promise<{ id: string }>
}

export default function EditUnlistedSharePage({ params }: EditUnlistedSharePageProps) {
  const { id } = use(params)
  return <UnlistedShareForm mode="edit" shareId={id} />
}
