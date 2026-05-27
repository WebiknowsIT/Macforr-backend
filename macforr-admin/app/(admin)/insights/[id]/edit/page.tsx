'use client'

import { use } from 'react'

import InsightForm from '@/components/InsightForm'

type EditInsightPageProps = {
  params: Promise<{ id: string }>
}

export default function EditInsightPage({ params }: EditInsightPageProps) {
  const { id } = use(params)
  return <InsightForm mode="edit" insightId={id} />
}
