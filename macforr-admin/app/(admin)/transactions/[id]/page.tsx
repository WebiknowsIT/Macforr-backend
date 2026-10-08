'use client'

import Link from 'next/link'
import {
  ArrowLeft,
  Loader2,
  UserCircle2,
} from 'lucide-react'
import { use, useEffect, useState } from 'react'
import toast from 'react-hot-toast'

import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getTransaction } from '@/services/admin-api/transactions'
import { UnlistedShareOrderActions } from '@/components/UnlistedShareOrderActions'
import type { AdminTransaction } from '@/types/transactions'

const transactionTypeLabels = {
  buy: 'Buy',
  sell: 'Sell',
  deposit: 'Deposit',
  withdrawal: 'Withdrawal',
  fee: 'Fee',
} as const

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

function formatDate(value: string) {
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

type TransactionDetailsPageProps = {
  params: Promise<{ id: string }>
}

export default function TransactionDetailsPage({ params }: TransactionDetailsPageProps) {
  const { id } = use(params)
  const [transaction, setTransaction] = useState<AdminTransaction | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function loadTransaction() {
      setIsLoading(true)
      try {
        const response = await getTransaction(id)
        setTransaction(response.data)
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Unable to load transaction.'
        )
        setTransaction(null)
      } finally {
        setIsLoading(false)
      }
    }

    void loadTransaction()
  }, [id])

  if (isLoading) {
    return (
      <div className="flex min-h-[320px] items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
      </div>
    )
  }

  if (!transaction) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-slate-600">Transaction not found.</p>
        <Button asChild variant="outline">
          <Link href="/transactions">
            <ArrowLeft className="h-4 w-4" />
            Back to Transactions
          </Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
        <Card>
          <CardHeader>
            <CardTitle>Transaction Information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-slate-500">Transaction ID</p>
              <p className="mt-1 text-sm font-mono text-slate-900">{transaction.id}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Transaction Type</p>
              <p className="mt-1 text-sm text-slate-900">
                {transactionTypeLabels[transaction.type] ?? transaction.type}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Unlisted Share</p>
              <p className="mt-1 text-sm text-slate-900">{transaction.unlistedShareName ?? '-'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Created At</p>
              <p className="mt-1 text-sm text-slate-900">{formatDate(transaction.createdAt)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Amount</p>
              <p className="mt-1 text-sm text-slate-900">{formatCurrency(transaction.amount)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Quantity</p>
              <p className="mt-1 text-sm text-slate-900">{transaction.quantity ?? '-'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Status</p>
              <div className="mt-1">
                <StatusBadge status={transaction.approvalStatus || transaction.status} />
              </div>
            </div>
            <div className="sm:col-span-2">
              <p className="text-sm font-medium text-slate-500">Review</p>
              <div className="mt-2">
                <UnlistedShareOrderActions
                  transaction={transaction}
                  onReviewed={setTransaction}
                />
                {transaction.status !== 'pending' ? (
                  <p className="text-sm text-slate-500">
                    {transaction.approvalLabel || 'This order is no longer waiting for approval.'}
                  </p>
                ) : null}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Investor Context</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-white p-2 shadow-sm">
                  <UserCircle2 className="h-5 w-5 text-slate-700" />
                </div>
                <div>
                  <p className="font-medium text-slate-900">{transaction.investorName ?? '-'}</p>
                  <p className="text-sm text-slate-500">{transaction.investorEmail ?? 'Email not available'}</p>
                </div>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm font-medium text-slate-500">Investor ID</p>
                <p className="mt-1 text-sm text-slate-900">{transaction.investorId ?? '-'}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">Company</p>
                <p className="mt-1 text-sm text-slate-900">{transaction.companyName ?? '-'}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">Phone</p>
                <p className="mt-1 text-sm text-slate-900">{transaction.investorPhone ?? '-'}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">Reference No</p>
                <div className="mt-1">
                  <p className="text-sm text-slate-900">{transaction.referenceNo ?? '-'}</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
