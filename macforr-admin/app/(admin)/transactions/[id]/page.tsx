import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  ArrowLeft,
  BadgeIndianRupee,
  CalendarClock,
  CreditCard,
  Receipt,
  UserCircle2,
} from 'lucide-react'

import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { investors, transactions } from '@/lib/data'

const investmentTypeLabels = {
  unlisted_shares: 'Unlisted Shares',
  gold: 'Gold',
  silver: 'Silver',
  fixed_deposit: 'Fixed Deposit',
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

export default async function TransactionDetailsPage(
  props: PageProps<'/transactions/[id]'>,
) {
  const { id } = await props.params
  const transaction = transactions.find((item) => item.id === id)

  if (!transaction) {
    notFound()
  }

  const investor = investors.find((item) => item.id === transaction.investorId)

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
              <p className="mt-1 text-sm text-slate-900">{investmentTypeLabels[transaction.type]}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Asset Name</p>
              <p className="mt-1 text-sm text-slate-900">{transaction.assetName}</p>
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
              <p className="mt-1 text-sm text-slate-900">{transaction.quantity}</p>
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
                  <p className="font-medium text-slate-900">{transaction.investorName}</p>
                  <p className="text-sm text-slate-500">{investor?.email ?? 'Email not available'}</p>
                </div>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm font-medium text-slate-500">Investor ID</p>
                <p className="mt-1 text-sm text-slate-900">{transaction.investorId}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">Corporate</p>
                <p className="mt-1 text-sm text-slate-900">{investor?.corporateName ?? '-'}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">Phone</p>
                <p className="mt-1 text-sm text-slate-900">{investor?.phone ?? '-'}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-slate-500">KYC Status</p>
                <div className="mt-1">
                  {investor ? <StatusBadge status={investor.kycStatus} /> : '-'}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
