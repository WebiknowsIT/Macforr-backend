'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Textarea } from '@/components/ui/textarea'
import type { LoanApplication } from '@/lib/loan-data'

export function LoanApplicationsClient({ applications }: { applications: LoanApplication[] }) {
  const [selectedId, setSelectedId] = useState<string | null>(applications[0]?.id ?? null)
  const [note, setNote] = useState('')

  const selectedApplication = applications.find((application) => application.id === selectedId) ?? null

  const handleAction = (action: 'approved' | 'follow_up') => {
    if (!selectedApplication) {
      return
    }

    toast.success(
      action === 'approved'
        ? `${selectedApplication.applicantName} marked as approved.`
        : `Follow-up set for ${selectedApplication.applicantName}.`,
    )
  }

  return (
    <Card className="border border-slate-200 shadow-sm">
      <CardHeader>
        <CardTitle>Application Review</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <select
          value={selectedId ?? ''}
          onChange={(event) => setSelectedId(event.target.value)}
          className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700"
        >
          {applications.map((application) => (
            <option key={application.id} value={application.id}>
              {application.applicantName} - {application.id}
            </option>
          ))}
        </select>

        {selectedApplication && (
          <div className="rounded-2xl bg-slate-50 p-4 text-sm text-slate-700">
            <p className="font-medium text-slate-900">{selectedApplication.applicantName}</p>
            <p className="mt-1">Requested: Rs {selectedApplication.requestedAmount.toLocaleString('en-IN')}</p>
            <p className="mt-1">CIBIL: {selectedApplication.cibilScore}</p>
            <p className="mt-1">Current note: {selectedApplication.note}</p>
          </div>
        )}

        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-700">Follow-up Note</p>
          <Textarea
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Add follow-up steps, missing documents, or approval notes..."
            className="min-h-28"
          />
        </div>

        <div className="flex gap-3">
          <Button onClick={() => handleAction('approved')} className="flex-1">
            Approve Application
          </Button>
          <Button variant="outline" onClick={() => handleAction('follow_up')} className="flex-1">
            Mark Follow-up
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}
