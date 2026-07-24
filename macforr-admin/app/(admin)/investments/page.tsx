'use client'

import { useMemo, useState } from 'react'
import {
  BadgeIndianRupee,
  BarChart3,
  Building2,
  Gem,
} from 'lucide-react'

import DataTable, { Column } from '@/components/DataTable'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { transactions, unlistedShares } from '@/lib/data'

type InvestmentBucketKey =
  | 'corporate_unlisted'
  | 'external_unlisted'
  | 'gold_silver'
  | 'fixed_deposit'

type InvestmentBucket = {
  key: InvestmentBucketKey
  label: string
  description: string
  totalInvested: number
  itemCount: number
}

type InvestmentDetailRow = {
  id: string
  name: string
  subtype: string
  totalInvested: number
  transactionCount: number
  origin: string
}

const bucketConfig: Record<
  InvestmentBucketKey,
  {
    label: string
    description: string
    icon: typeof Building2
    badgeClass: string
  }
> = {
  corporate_unlisted: {
    label: 'Corporate Unlisted',
    description: 'Internal corporate unlisted share investments',
    icon: Building2,
    badgeClass: 'border-blue-200 bg-blue-50 text-blue-700',
  },
  external_unlisted: {
    label: 'External Unlisted Shares',
    description: 'Marketplace and external unlisted shares',
    icon: BarChart3,
    badgeClass: 'border-indigo-200 bg-indigo-50 text-indigo-700',
  },
  gold_silver: {
    label: 'Gold / Silver',
    description: 'Commodity allocations across gold and silver',
    icon: Gem,
    badgeClass: 'border-amber-200 bg-amber-50 text-amber-700',
  },
  fixed_deposit: {
    label: 'Fixed Deposit',
    description: 'Fixed deposit investment allocations',
    icon: BadgeIndianRupee,
    badgeClass: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
}

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

function buildBucketDetails(bucket: InvestmentBucketKey): InvestmentDetailRow[] {
  if (bucket === 'corporate_unlisted' || bucket === 'external_unlisted') {
    return unlistedShares
      .filter((share) =>
        bucket === 'corporate_unlisted' ? share.type === 'internal' : share.type === 'external',
      )
      .map((share) => {
        const shareTransactions = transactions.filter(
          (transaction) =>
            transaction.type === 'unlisted_shares' && (transaction.unlistedShareName ?? transaction.assetName) === share.companyName,
        )

        return {
          id: share.id,
          name: share.companyName,
          subtype: share.type === 'internal' ? 'Corporate Unlisted' : 'External Unlisted',
          totalInvested: shareTransactions.reduce((sum, transaction) => sum + transaction.amount, 0),
          transactionCount: shareTransactions.length,
          origin: share.corporateName ?? 'Marketplace sourced',
        }
      })
  }

  if (bucket === 'gold_silver') {
    return ['gold', 'silver'].map((commodity) => {
      const commodityTransactions = transactions.filter((transaction) => transaction.type === commodity)

      return {
        id: commodity,
        name: commodity === 'gold' ? 'Gold' : 'Silver',
        subtype: commodity === 'gold' ? 'Commodity - Gold' : 'Commodity - Silver',
        totalInvested: commodityTransactions.reduce((sum, transaction) => sum + transaction.amount, 0),
        transactionCount: commodityTransactions.length,
        origin: 'Treasury commodity desk',
      }
    })
  }

  const fdTransactions = transactions.filter((transaction) => transaction.type === 'fixed_deposit')

  return [
    {
      id: 'fixed_deposit',
      name: 'Fixed Deposit',
      subtype: 'FD',
      totalInvested: fdTransactions.reduce((sum, transaction) => sum + transaction.amount, 0),
      transactionCount: fdTransactions.length,
      origin: 'Treasury desk',
    },
  ]
}

export default function InvestmentsPage() {
  const buckets = useMemo<InvestmentBucket[]>(() => {
    const corporateUnlisted = unlistedShares
      .filter((share) => share.type === 'internal')
      .reduce((sum, share) => {
        const total = transactions
          .filter(
            (transaction) =>
              transaction.type === 'unlisted_shares' && (transaction.unlistedShareName ?? transaction.assetName) === share.companyName,
          )
          .reduce((amount, transaction) => amount + transaction.amount, 0)

        return sum + total
      }, 0)

    const externalUnlisted = unlistedShares
      .filter((share) => share.type === 'external')
      .reduce((sum, share) => {
        const total = transactions
          .filter(
            (transaction) =>
              transaction.type === 'unlisted_shares' && (transaction.unlistedShareName ?? transaction.assetName) === share.companyName,
          )
          .reduce((amount, transaction) => amount + transaction.amount, 0)

        return sum + total
      }, 0)

    const goldSilver = transactions
      .filter((transaction) => transaction.type === 'gold' || transaction.type === 'silver')
      .reduce((sum, transaction) => sum + transaction.amount, 0)

    const fixedDeposit = transactions
      .filter((transaction) => transaction.type === 'fixed_deposit')
      .reduce((sum, transaction) => sum + transaction.amount, 0)

    return [
      {
        key: 'corporate_unlisted',
        label: bucketConfig.corporate_unlisted.label,
        description: bucketConfig.corporate_unlisted.description,
        totalInvested: corporateUnlisted,
        itemCount: unlistedShares.filter((share) => share.type === 'internal').length,
      },
      {
        key: 'external_unlisted',
        label: bucketConfig.external_unlisted.label,
        description: bucketConfig.external_unlisted.description,
        totalInvested: externalUnlisted,
        itemCount: unlistedShares.filter((share) => share.type === 'external').length,
      },
      {
        key: 'gold_silver',
        label: bucketConfig.gold_silver.label,
        description: bucketConfig.gold_silver.description,
        totalInvested: goldSilver,
        itemCount: 2,
      },
      {
        key: 'fixed_deposit',
        label: bucketConfig.fixed_deposit.label,
        description: bucketConfig.fixed_deposit.description,
        totalInvested: fixedDeposit,
        itemCount: 1,
      },
    ]
  }, [])

  const [selectedBucket, setSelectedBucket] = useState<InvestmentBucketKey>('corporate_unlisted')

  const selectedBucketMeta = buckets.find((bucket) => bucket.key === selectedBucket) ?? buckets[0]
  const detailRows = useMemo(() => buildBucketDetails(selectedBucket), [selectedBucket])

  const totalInvested = buckets.reduce((sum, bucket) => sum + bucket.totalInvested, 0)

  const columns: Column<InvestmentDetailRow>[] = [
    {
      key: 'name',
      header: 'Investment',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.name}</p>
          <p className="text-sm text-slate-500">{row.origin}</p>
        </div>
      ),
    },
    {
      key: 'subtype',
      header: 'Type',
      render: (row) => <span className="text-sm text-slate-700">{row.subtype}</span>,
    },
    {
      key: 'totalInvested',
      header: 'Total Investment',
      render: (row) => (
        <span className="font-medium text-slate-900">{formatCurrency(row.totalInvested)}</span>
      ),
    },
    {
      key: 'transactionCount',
      header: 'Transactions',
      render: (row) => <span className="font-medium text-slate-900">{row.transactionCount}</span>,
    },
  ]

  return (
    <div className="space-y-6">
      <Card className="border border-slate-200 shadow-sm">
        <CardContent className="p-6">
          <p className="text-sm text-slate-500">Total Investment Done</p>
          <p className="mt-2 text-3xl font-semibold text-slate-900">{formatCurrency(totalInvested)}</p>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {buckets.map((bucket) => {
          const config = bucketConfig[bucket.key]
          const Icon = config.icon
          const isActive = selectedBucket === bucket.key

          return (
            <button
              key={bucket.key}
              type="button"
              onClick={() => setSelectedBucket(bucket.key)}
              className={`
                rounded-2xl border text-left transition cursor-pointer
                ${
                  isActive
                    ? 'border-slate-900 bg-slate-900 text-white shadow-lg'
                    : 'border-slate-200 bg-white text-slate-900 shadow-sm hover:border-slate-300'
                }
              `}
            >
              <div className="p-5">
                <div className="flex items-start justify-between gap-3">
                  <div
                    className={`rounded-2xl p-3 ${
                      isActive ? 'bg-white/10 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <Badge
                    variant="outline"
                    className={isActive ? 'border-white/20 bg-white/10 text-white' : config.badgeClass}
                  >
                    {bucket.itemCount}
                  </Badge>
                </div>
                <p className="mt-4 text-sm font-medium">{bucket.label}</p>
                <p className={`mt-1 text-2xl font-semibold ${isActive ? 'text-white' : 'text-slate-900'}`}>
                  {formatCurrency(bucket.totalInvested)}
                </p>
                <p className={`mt-2 text-sm ${isActive ? 'text-slate-200' : 'text-slate-500'}`}>
                  {bucket.description}
                </p>
              </div>
            </button>
          )
        })}
      </div>

      <Card className="border border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle>{selectedBucketMeta?.label ?? 'Investment Details'}</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            data={detailRows}
            columns={columns}
            searchPlaceholder="Search investment details..."
            emptyMessage="No investment details found for this category."
          />
        </CardContent>
      </Card>
    </div>
  )
}
