'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'

import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PageLoader } from '@/components/ui/page-loader'
import { Textarea } from '@/components/ui/textarea'
import {
  getCorporateCardApplication,
  reviewCorporateCardApplication,
} from '@/services/admin-api/corporate-cards'
import type { CorporateCardApplicationDetails } from '@/types/corporate-cards'

type ApplicationReviewClientProps = {
  applicationId: string
}

function formatDate(value?: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function ApplicationReviewClient({ applicationId }: ApplicationReviewClientProps) {
  const router = useRouter()
  const [application, setApplication] = useState<CorporateCardApplicationDetails | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [eligibilityNote, setEligibilityNote] = useState('')
  const [rejectionReason, setRejectionReason] = useState('')

  useEffect(() => {
    async function loadApplication() {
      setIsLoading(true)
      try {
        const response = await getCorporateCardApplication(applicationId)
        setApplication(response.data)
        setEligibilityNote(response.data.eligibilityNote || '')
        setRejectionReason(response.data.rejectionReason || '')
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : 'Unable to load corporate card application.'
        )
        router.push('/corporate-cards/applications')
      } finally {
        setIsLoading(false)
      }
    }

    void loadApplication()
  }, [applicationId, router])

  const handleReview = async (status: 'under_review' | 'assigned' | 'rejected') => {
    if (status === 'rejected' && !rejectionReason.trim()) {
      toast.error('Rejection reason is required.')
      return
    }

    setIsSubmitting(true)
    try {
      const response = await reviewCorporateCardApplication(applicationId, {
        status,
        eligibilityNote: eligibilityNote.trim() || undefined,
        rejectionReason: status === 'rejected' ? rejectionReason.trim() : undefined,
      })
      setApplication(response.data)
      toast.success(response.message || 'Application updated successfully.')
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to update application.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  if (isLoading || !application) {
    return <PageLoader label="Loading application..." />
  }

  const isFinalized = application.status === 'assigned' || application.status === 'rejected'

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-slate-950 via-slate-900 to-violet-900 px-6 py-7 text-white shadow-xl">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight">
              {application.referenceCode || `Application #${application.id}`}
            </h1>
            <StatusBadge status={application.status} className="border-white/20 bg-white/10 text-white" />
          </div>
          <p className="max-w-3xl text-sm text-slate-300">
            {application.bank} — {application.subtitle}
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Applicant</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">
              {application.applicantName || '—'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Company</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">
              {application.companyName || '—'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Credit Limit</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">
              {application.creditLimit || '—'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Applied On</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">
              {formatDate(application.appliedAt)}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Applicant Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-slate-500">Email</p>
              <p className="mt-1 text-sm text-slate-900">{application.email || '—'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Phone</p>
              <p className="mt-1 text-sm text-slate-900">{application.phone || '—'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">KYC Status</p>
              <div className="mt-1">
                <StatusBadge status={application.kycStatus || 'pending'} />
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Signup Completed</p>
              <p className="mt-1 text-sm text-slate-900">
                {application.signupCompleted ? 'Yes' : 'No'}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Profile Share Authorized</p>
              <p className="mt-1 text-sm text-slate-900">
                {application.authorizedProfileShare ? 'Yes' : 'No'}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Annual Fee</p>
              <p className="mt-1 text-sm text-slate-900">{application.annualFee || '—'}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Company Profile</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-slate-500">Registration Number</p>
              <p className="mt-1 text-sm text-slate-900">
                {application.companyProfile.registrationNumber || '—'}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Company Type</p>
              <p className="mt-1 text-sm text-slate-900">
                {application.companyProfile.companyType || '—'}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">KYC Status</p>
              <div className="mt-1">
                <StatusBadge status={application.companyProfile.kycStatus || 'pending'} />
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Signup Completed</p>
              <p className="mt-1 text-sm text-slate-900">
                {application.companyProfile.signupCompleted ? 'Yes' : 'No'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Card Eligibility Requirements</CardTitle>
        </CardHeader>
        <CardContent>
          {application.cardEligibilityRequirements.length > 0 ? (
            <ul className="list-disc space-y-2 pl-5 text-sm text-slate-700">
              {application.cardEligibilityRequirements.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No eligibility requirements configured.</p>
          )}
        </CardContent>
      </Card>

      {application.eligibilitySnapshot ? (
        <Card>
          <CardHeader>
            <CardTitle>Eligibility Snapshot</CardTitle>
          </CardHeader>
          <CardContent>
            <pre className="overflow-x-auto rounded-xl bg-slate-50 p-4 text-xs text-slate-700">
              {JSON.stringify(application.eligibilitySnapshot, null, 2)}
            </pre>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Review Actions</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-700">Eligibility note</p>
            <Textarea
              value={eligibilityNote}
              onChange={(event) => setEligibilityNote(event.target.value)}
              placeholder="Add eligibility review notes..."
              className="min-h-24"
              disabled={isFinalized || isSubmitting}
            />
          </div>

          <div className="space-y-2">
            <p className="text-sm font-medium text-slate-700">Rejection reason</p>
            <Textarea
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              placeholder="Required when rejecting an application..."
              className="min-h-24"
              disabled={isFinalized || isSubmitting}
            />
          </div>

          {application.reviewedAt ? (
            <p className="text-sm text-slate-500">
              Reviewed: {formatDate(application.reviewedAt)}
            </p>
          ) : null}
          {application.assignedAt ? (
            <p className="text-sm text-slate-500">
              Assigned: {formatDate(application.assignedAt)}
            </p>
          ) : null}

          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              variant="outline"
              disabled={isFinalized || isSubmitting}
              onClick={() => void handleReview('under_review')}
              className="flex-1"
            >
              Mark Under Review
            </Button>
            <Button
              disabled={isFinalized || isSubmitting}
              onClick={() => void handleReview('assigned')}
              className="flex-1"
            >
              Assign Card
            </Button>
            <Button
              variant="destructive"
              disabled={isFinalized || isSubmitting}
              onClick={() => void handleReview('rejected')}
              className="flex-1"
            >
              Reject Application
            </Button>
          </div>

          <div className="flex gap-3 pt-2">
            <Button variant="outline" asChild>
              <Link href="/corporate-cards/applications">Back to Applications</Link>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
