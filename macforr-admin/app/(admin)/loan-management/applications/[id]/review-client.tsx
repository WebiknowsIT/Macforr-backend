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
  getLoanApplication,
  updateLoanApplicationStatus,
} from '@/services/admin-api/loans'
import type {
  AdminLoanApplication,
  LoanApplicationStatus,
} from '@/types/loans'

type ApplicationReviewClientProps = {
  applicationId: string
}

function formatMoney(value?: number | null) {
  if (value == null) return '—'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)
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

export function ApplicationReviewClient({
  applicationId,
}: ApplicationReviewClientProps) {
  const router = useRouter()
  const [application, setApplication] = useState<AdminLoanApplication | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [note, setNote] = useState('')

  useEffect(() => {
    async function loadApplication() {
      setIsLoading(true)
      try {
        const response = await getLoanApplication(applicationId)
        setApplication(response.data)
        setNote(response.data.note || '')
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Unable to load loan application.'
        )
        router.push('/loan-management/applications')
      } finally {
        setIsLoading(false)
      }
    }

    void loadApplication()
  }, [applicationId, router])

  const handleReview = async (status: LoanApplicationStatus) => {
    if (!application) return

    if (status === 'rejected' && !note.trim()) {
      toast.error('Rejection reason is required.')
      return
    }

    setIsSubmitting(true)
    try {
      const response = await updateLoanApplicationStatus(applicationId, {
        status,
        rejectionReason: status === 'rejected' ? note.trim() : undefined,
        note: note.trim() || undefined,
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold text-slate-900">
              {application.applicantName || 'Loan Application'}
            </h1>
            <StatusBadge status={application.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {application.loanTitle || 'Loan'} • Ref{' '}
            {application.referenceCode || application.id}
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/loan-management/applications">Back to applications</Link>
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Applicant Details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-slate-500">Name</p>
              <p className="mt-1 text-sm text-slate-900">
                {application.applicantName || '—'}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Email</p>
              <p className="mt-1 text-sm text-slate-900">{application.email || '—'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Phone</p>
              <p className="mt-1 text-sm text-slate-900">{application.phone || '—'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Company</p>
              <p className="mt-1 text-sm text-slate-900">{application.company || '—'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Requested Amount</p>
              <p className="mt-1 text-sm text-slate-900">
                {formatMoney(application.requestedAmount)}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Requested Tenure</p>
              <p className="mt-1 text-sm text-slate-900">
                {application.requestedTenure != null
                  ? `${application.requestedTenure} months`
                  : '—'}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Applied At</p>
              <p className="mt-1 text-sm text-slate-900">
                {formatDate(application.appliedAt)}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Loan Product</p>
              <p className="mt-1 text-sm text-slate-900">
                <Link
                  href={`/loan-management/${application.loanId}`}
                  className="text-blue-600 underline"
                >
                  {application.loanTitle || `#${application.loanId}`}
                </Link>
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Review Actions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-700">Note / Rejection Reason</p>
              <Textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Add review notes or rejection reason..."
                className="min-h-28"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Button
                disabled={isSubmitting}
                onClick={() => void handleReview('under_review')}
              >
                Mark Under Review
              </Button>
              <Button
                disabled={isSubmitting}
                onClick={() => void handleReview('approved')}
              >
                Approve
              </Button>
              <Button
                variant="outline"
                disabled={isSubmitting}
                onClick={() => void handleReview('disbursed')}
              >
                Mark Disbursed
              </Button>
              <Button
                variant="outline"
                disabled={isSubmitting}
                onClick={() => void handleReview('rejected')}
              >
                Reject
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
