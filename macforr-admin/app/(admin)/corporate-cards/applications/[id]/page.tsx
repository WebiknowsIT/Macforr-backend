'use client'

import { use } from 'react'

import { ApplicationReviewClient } from './review-client'

type ApplicationDetailPageProps = {
  params: Promise<{ id: string }>
}

export default function ApplicationDetailPage({ params }: ApplicationDetailPageProps) {
  const { id } = use(params)
  return <ApplicationReviewClient applicationId={id} />
}
