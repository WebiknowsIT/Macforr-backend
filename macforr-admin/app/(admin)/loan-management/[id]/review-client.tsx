'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import { updateLoanApplicationStatus } from '@/services/admin-api/loans'
import type { AdminLoanApplication, LoanApplicationStatus } from '@/types/loans'

type LoanApplicationsClientProps = {
  applications: AdminLoanApplication[]
  onUpdated?: (application: AdminLoanApplication) => void
}

export function LoanApplicationsClient({
  applications,
  onUpdated,
}: LoanApplicationsClientProps) {
  const [selectedId, setSelectedId] = useState<number | null>(applications[0]?.id ?? null)
  const [note, setNote] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const selectedApplication =
    applications.find((application) => application.id === selectedId) ?? null

  const handleAction = async (status: LoanApplicationStatus) => {
    if (!selectedApplication) return

    if (status === 'rejected' && !note.trim()) {
      toast.error('Add a note / rejection reason first.')
      return
    }

    setIsSubmitting(true)
    try {
      const response = await updateLoanApplicationStatus(selectedApplication.id, {
        status,
        rejectionReason: status === 'rejected' ? note.trim() : undefined,
        note: note.trim() || undefined,
      })
      onUpdated?.(response.data)
      toast.success(response.message || `Marked as ${status}.`)
      setNote('')
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to update application status.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Card className="border border-slate-200 shadow-sm">
      <CardHeader>
        <CardTitle>Quick Application Review</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {applications.length ? (
          <>
            <select
              value={selectedId ?? ''}
              onChange={(event) => setSelectedId(Number(event.target.value))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700"
            >
              {applications.map((application) => (
                <option key={application.id} value={application.id}>
                  {application.applicantName || 'Applicant'} - #{application.id}
                </option>
              ))}
            </select>

            {selectedApplication ? (
              <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
                <p className="font-medium text-slate-900">
                  {selectedApplication.applicantName || 'Applicant'}
                </p>
                <p className="mt-1">
                  Requested: Rs{' '}
                  {Number(selectedApplication.requestedAmount || 0).toLocaleString('en-IN')}
                </p>
                <p className="mt-1">Status: {selectedApplication.status}</p>
                <p className="mt-1">
                  Current note: {selectedApplication.note || '—'}
                </p>
              </div>
            ) : null}

            <div className="space-y-2">
              <p className="text-sm font-medium text-slate-700">Note / Rejection Reason</p>
              <Textarea
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Add review notes or rejection reason..."
                className="min-h-28"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Button
                disabled={isSubmitting || !selectedApplication}
                onClick={() => void handleAction('approved')}
              >
                Approve
              </Button>
              <Button
                variant="outline"
                disabled={isSubmitting || !selectedApplication}
                onClick={() => void handleAction('under_review')}
              >
                Under Review
              </Button>
              <Button
                variant="outline"
                disabled={isSubmitting || !selectedApplication}
                onClick={() => void handleAction('rejected')}
              >
                Reject
              </Button>
            </div>
          </>
        ) : (
          <p className="text-sm text-slate-500">No applications to review.</p>
        )}
      </CardContent>
    </Card>
  )
}
