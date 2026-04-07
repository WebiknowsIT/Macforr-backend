'use client'

import DataTable, { type Column } from '@/components/DataTable'
import { Badge } from '@/components/ui/badge'
import type { ReferrerRecord } from '@/lib/refer-earn-data'

type ReferralHistoryItem = ReferrerRecord['referralHistory'][number]

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

interface ReferralHistoryTableProps {
  rewardRate: number
  referralHistory: ReferralHistoryItem[]
}

export default function ReferralHistoryTable({
  rewardRate,
  referralHistory,
}: ReferralHistoryTableProps) {
  const columns: Column<ReferralHistoryItem>[] = [
    {
      key: 'referredInvestor',
      header: 'Referred Investor',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.referredInvestor}</p>
          <p className="text-sm text-slate-500">Joined on {row.joinedAt}</p>
        </div>
      ),
    },
    {
      key: 'investmentProduct',
      header: 'Investment Product',
      render: (row) => (
        <span className="text-sm text-slate-700">{row.investmentProduct}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge
          variant="outline"
          className={
            row.status === 'invested'
              ? 'border-green-200 bg-green-50 text-green-700'
              : 'border-slate-200 bg-slate-50 text-slate-700'
          }
        >
          {row.status === 'invested' ? 'Invested' : 'Joined'}
        </Badge>
      ),
    },
    {
      key: 'investmentAmount',
      header: 'Investment Amount',
      render: (row) => (
        <span className="font-medium text-slate-900">{formatCurrency(row.investmentAmount)}</span>
      ),
    },
    {
      key: 'rewardRate',
      header: 'Reward %',
      render: () => <span className="text-slate-700">{rewardRate}%</span>,
      sortable: false,
      searchable: false,
    },
    {
      key: 'rewardEarned',
      header: 'Reward Earned',
      render: (row) => (
        <span className="font-medium text-emerald-700">{formatCurrency(row.rewardEarned)}</span>
      ),
    },
  ]

  return (
    <DataTable
      data={referralHistory}
      columns={columns}
      itemsPerPage={5}
      searchPlaceholder="Search referred investors..."
      emptyMessage="No referral history available"
    />
  )
}
