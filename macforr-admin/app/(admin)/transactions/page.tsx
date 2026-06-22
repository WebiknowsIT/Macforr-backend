'use client'

import { Receipt } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'

import DataTable, { Column } from '@/components/DataTable'
import { StatusBadge } from '@/components/StatusBadge'
import TableActionMenu from '@/components/TableActionMenu'
import TableFilterPopover, { type TableFilterSection } from '@/components/TableFilterPopover'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { listTransactions } from '@/services/admin-api/transactions'
import type { AdminTransaction, BackendTransactionStatus, BackendTransactionType } from '@/types/transactions'

const transactionFilterSections: TableFilterSection[] = [
  {
    id: 'status',
    label: 'Status',
    options: [
      { label: 'Success', value: 'success' },
      { label: 'Processing', value: 'processing' },
      { label: 'Pending', value: 'pending' },
      { label: 'Failed', value: 'failed' },
      { label: 'Cancelled', value: 'cancelled' },
    ],
  },
  {
    id: 'type',
    label: 'Type',
    options: [
      { label: 'Buy', value: 'buy' },
      { label: 'Sell', value: 'sell' },
      { label: 'Deposit', value: 'deposit' },
      { label: 'Withdrawal', value: 'withdrawal' },
      { label: 'Fee', value: 'fee' },
    ],
  },
]

const investmentTypeLabels = {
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

export default function Transactions() {
  const router = useRouter()
  const [transactions, setTransactions] = useState<AdminTransaction[]>([])
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 })
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [statusFilter, setStatusFilter] = useState<string[]>([])
  const [typeFilter, setTypeFilter] = useState<string[]>([])

  const totalPages = Math.max(
    1,
    Math.ceil(pagination.total / Math.max(1, pagination.limit))
  )

  const loadTransactions = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await listTransactions({
        search,
        page,
        status: statusFilter[0],
        type: typeFilter[0],
      })
      setTransactions(response.data.items)
      setPagination(response.data.pagination)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to fetch transactions.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [search, page, statusFilter, typeFilter])

  useEffect(() => {
    void loadTransactions()
  }, [loadTransactions])

  const handleFilterChange = (sectionId: string, values: string[]) => {
    if (sectionId === 'status') {
      setStatusFilter(values)
      setPage(1)
      return
    }

    if (sectionId === 'type') {
      setTypeFilter(values)
      setPage(1)
    }
  }

  const clearFilters = () => {
    setStatusFilter([])
    setTypeFilter([])
    setPage(1)
  }

  const activeFilterCount =
    statusFilter.length +
    typeFilter.length

  const handleDownloadClick = () => {
    const rows = transactions.map((transaction) => ({
      'Transaction ID': transaction.id,
      Investor: transaction.investorName ?? '-',
      Type: investmentTypeLabels[transaction.type as BackendTransactionType] ?? transaction.type,
      'Unlisted Share': transaction.unlistedShareName ?? '-',
      Amount: transaction.amount,
      Quantity: transaction.quantity,
      Status: transaction.status,
      Date: new Date(transaction.createdAt).toLocaleString('en-IN'),
    }))

    const headers = Object.keys(rows[0] ?? {
      'Transaction ID': '',
      Investor: '',
      Type: '',
      'Unlisted Share': '',
      Amount: '',
      Quantity: '',
      Status: '',
      Date: '',
    })

    const csv = [
      headers.join(','),
      ...rows.map((row) =>
        headers
          .map((header) => `"${String(row[header as keyof typeof row] ?? '').replace(/"/g, '""')}"`)
          .join(','),
      ),
    ].join('\n')

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', 'transactions.csv')
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
  }

  const columns: Column<AdminTransaction>[] = [
    {
      key: 'id',
      header: 'Transaction ID',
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
      key: 'type',
      header: 'Type',
      render: (row) => (
        <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">
          {investmentTypeLabels[row.type as BackendTransactionType] ?? row.type}
        </Badge>
      ),
    },
    {
      key: 'unlistedShareName',
      header: 'Unlisted Share',
      render: (row) => (
        <span className="text-sm text-slate-700">{row.unlistedShareName ?? '-'}</span>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (row) => (
        <span className="font-medium text-gray-900">{formatCurrency(row.amount)}</span>
      ),
    },
    {
      key: 'quantity',
      header: 'Quantity',
      render: (row) => row.quantity ?? '-',
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status as BackendTransactionStatus} />,
    },
    {
      key: 'createdAt',
      header: 'Date',
      render: (row) => (
        <span className="text-sm text-gray-600">
          {new Date(row.createdAt).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      sortable: false,
      searchable: false,
      render: (row) => (
        <TableActionMenu
          items={[
            {
              label: 'View',
              onSelect: () => router.push(`/transactions/${row.id}`),
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-50 p-2">
                <Receipt className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Total Transactions</p>
                <p className="text-2xl font-semibold text-gray-900">{transactions.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Success</p>
            <p className="mt-1 text-2xl font-semibold text-green-600">
              {transactions.filter((t) => t.status === 'success').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Processing</p>
            <p className="mt-1 text-2xl font-semibold text-blue-600">
              {transactions.filter((t) => t.status === 'processing').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Total Volume</p>
            <p className="mt-1 text-2xl font-semibold text-gray-900">
              {formatCurrency(transactions.reduce((sum, t) => sum + t.amount, 0))}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            data={transactions}
            columns={columns}
            showSearch
            searchPlaceholder="Search transactions..."
            searchValue={search}
            onSearchValueChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            disableClientSearch
            disableClientPagination
            showDownloadButton
            onDownloadClick={handleDownloadClick}
            emptyMessage={isLoading ? 'Loading transactions...' : 'No transactions found.'}
            toolbarActions={
              <TableFilterPopover
                sections={transactionFilterSections}
                selectedValues={{ status: statusFilter, type: typeFilter }}
                onSelectionChange={handleFilterChange}
                onClear={clearFilters}
                buttonLabel="Filter"
                activeFilterCount={activeFilterCount}
              />
            }
          />
          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <p className="text-sm text-slate-500">
              Page {pagination.page} of {totalPages} ({pagination.total} total)
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 disabled:opacity-50"
                disabled={page <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                {'<'}
              </button>
              <button
                type="button"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 disabled:opacity-50"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                {'>'}
              </button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
