'use client'

import { useParams } from 'next/navigation'

import { ApplicationReviewClient } from './review-client'

export default function LoanApplicationDetailsPage() {
  const params = useParams<{ id: string }>()
  return <ApplicationReviewClient applicationId={params.id} />
}
