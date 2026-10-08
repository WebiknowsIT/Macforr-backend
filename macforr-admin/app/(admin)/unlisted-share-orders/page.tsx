'use client'

import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'

import DataTable, { Column } from '@/components/DataTable'
import { StatusBadge } from '@/components/StatusBadge'
import { UnlistedShareOrderActions } from '@/components/UnlistedShareOrderActions'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { listTransactions } from '@/services/admin-api/transactions'
import type { AdminTransaction, BackendTransactionStatus } from '@/types/transactions'

const STATUS_TABS: { label: string; value: BackendTransactionStatus }[] = [
  { label: 'Pending approval', value: 'pending' },
  { label: 'Approved', value: 'success' },
  { label: 'Rejected', value: 'failed' },
]

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export default function UnlistedShareOrdersPage() {
  const [status, setStatus] = useState<BackendTransactionStatus>('pending')
  const [orders, setOrders] = useState<AdminTransaction[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')

  const loadOrders = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await listTransactions({
        search,
        status,
        type: 'buy',
        page: 1,
        limit: 50,
      })
      setOrders(response.data.items.filter((item) => item.unlistedShareId != null))
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to fetch share orders.')
    } finally {
      setIsLoading(false)
    }
  }, [search, status])

  useEffect(() => {
    void loadOrders()
  }, [loadOrders])

  const columns: Column<AdminTransaction>[] = [
    {
      key: 'id',
      header: 'Order',
      render: (row) => <span className="font-mono text-sm text-gray-900">{row.id}</span>,
    },
    {
      key: 'investorName',
      header: 'Investor',
      render: (row) => (
        <div>
          <p className="text-sm font-medium text-slate-900">{row.investorName ?? '-'}</p>
          <p className="text-xs text-slate-500">{row.investorEmail ?? '-'}</p>
        </div>
      ),
    },
    {
      key: 'unlistedShareName',
      header: 'Share',
      render: (row) => (
        <div>
          <p className="text-sm text-slate-900">{row.unlistedShareName ?? '-'}</p>
          <p className="text-xs text-slate-500">{row.companyName ?? ''}</p>
        </div>
      ),
    },
    {
      key: 'quantity',
      header: 'Qty',
      render: (row) => row.quantity ?? '-',
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (row) => (
        <span className="font-medium text-gray-900">{formatCurrency(row.amount)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.approvalStatus || row.status} />,
    },
    {
      key: 'createdAt',
      header: 'Requested',
      render: (row) => (
        <span className="text-sm text-gray-600">
          {new Date(row.createdAt).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Review',
      sortable: false,
      searchable: false,
      render: (row) => (
        <UnlistedShareOrderActions
          transaction={row}
          onReviewed={() => {
            void loadOrders()
          }}
        />
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Unlisted share orders</h1>
        <p className="mt-1 text-sm text-slate-500">
          Approve a request to add the shares to the investor portfolio. Rejected requests stay out of the portfolio.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((tab) => (
          <button
            key={tab.value}
            type="button"
            onClick={() => setStatus(tab.value)}
            className={`rounded-full border px-4 py-1.5 text-sm ${
              status === tab.value
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>
            {STATUS_TABS.find((tab) => tab.value === status)?.label} orders
          </CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            data={orders}
            columns={columns}
            showSearch
            searchPlaceholder="Search investor or share..."
            searchValue={search}
            onSearchValueChange={setSearch}
            disableClientSearch
            emptyMessage={isLoading ? 'Loading orders...' : 'No unlisted share orders found.'}
          />
        </CardContent>
      </Card>
    </div>
  )
}
