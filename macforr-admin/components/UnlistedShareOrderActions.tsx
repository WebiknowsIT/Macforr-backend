'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'

import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Textarea } from '@/components/ui/textarea'
import { reviewTransaction } from '@/services/admin-api/transactions'
import type { AdminTransaction } from '@/types/transactions'

type Decision = 'approve' | 'reject'

export function canReviewUnlistedOrder(transaction: AdminTransaction) {
  return (
    transaction.type === 'buy' &&
    transaction.unlistedShareId != null &&
    transaction.status === 'pending'
  )
}

type UnlistedShareOrderActionsProps = {
  transaction: AdminTransaction
  onReviewed: (transaction: AdminTransaction) => void
}

export function UnlistedShareOrderActions({
  transaction,
  onReviewed,
}: UnlistedShareOrderActionsProps) {
  const [decision, setDecision] = useState<Decision | null>(null)
  const [remarks, setRemarks] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (!canReviewUnlistedOrder(transaction)) {
    return null
  }

  const closeDialog = () => {
    if (isSubmitting) return
    setDecision(null)
    setRemarks('')
  }

  const submit = async () => {
    if (!decision) return
    setIsSubmitting(true)
    try {
      const response = await reviewTransaction(transaction.id, decision, remarks)
      toast.success(
        decision === 'approve'
          ? 'Purchase approved. It will show in the investor portfolio.'
          : 'Purchase request rejected.'
      )
      setDecision(null)
      setRemarks('')
      onReviewed(response.data)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to update the order.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Button type="button" size="sm" onClick={() => setDecision('approve')}>
          Approve
        </Button>
        <Button
          type="button"
          size="sm"
          variant="destructive"
          onClick={() => setDecision('reject')}
        >
          Reject
        </Button>
      </div>

      <AlertDialog open={decision !== null} onOpenChange={(open) => !open && closeDialog()}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {decision === 'approve' ? 'Approve purchase request' : 'Reject purchase request'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {decision === 'approve'
                ? `${transaction.unlistedShareName ?? 'This share'} for ${transaction.investorName ?? 'the investor'} will be added to their portfolio.`
                : 'This order will stay out of the investor portfolio.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Textarea
            value={remarks}
            onChange={(event) => setRemarks(event.target.value)}
            placeholder="Remarks (optional)"
          />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isSubmitting}>Cancel</AlertDialogCancel>
            <Button
              type="button"
              variant={decision === 'reject' ? 'destructive' : 'default'}
              disabled={isSubmitting}
              onClick={() => void submit()}
            >
              {isSubmitting ? 'Saving...' : decision === 'approve' ? 'Approve' : 'Reject'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
