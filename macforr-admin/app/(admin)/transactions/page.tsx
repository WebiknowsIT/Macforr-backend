'use client';

import { Receipt } from 'lucide-react';
import { useMemo, useState } from 'react';

import DataTable, { Column } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import TableActionMenu from '@/components/TableActionMenu';
import TableFilterPopover, { type TableFilterSection } from '@/components/TableFilterPopover';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { transactions } from '@/lib/data';
import type { Transaction } from '@/types';

const transactionFilterSections: TableFilterSection[] = [
  {
    id: 'status',
    label: 'Status',
    options: [
      { label: 'Completed', value: 'completed' },
      { label: 'Processing', value: 'processing' },
      { label: 'Pending', value: 'pending' },
      { label: 'Failed', value: 'failed' },
    ],
  },
  {
    id: 'type',
    label: 'Type',
    options: [
      { label: 'Unlisted Shares', value: 'unlisted_shares' },
      { label: 'Gold', value: 'gold' },
      { label: 'Silver', value: 'silver' },
      { label: 'Fixed Deposit', value: 'fixed_deposit' },
    ],
  },
]

const investmentTypeLabels = {
  unlisted_shares: 'Unlisted Shares',
  gold: 'Gold',
  silver: 'Silver',
  fixed_deposit: 'Fixed Deposit',
} as const;

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function Transactions() {
  const [statusFilter, setStatusFilter] = useState<string[]>([])
  const [typeFilter, setTypeFilter] = useState<string[]>([])
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const filteredTransactions = useMemo(() => {
    return transactions.filter((transaction) => {
      const matchesStatus =
        statusFilter.length === 0 || statusFilter.includes(transaction.status)
      const matchesType =
        typeFilter.length === 0 || typeFilter.includes(transaction.type)

      const transactionDate = new Date(transaction.createdAt)
      const matchesFrom = !dateFrom || transactionDate >= new Date(`${dateFrom}T00:00:00`)
      const matchesTo = !dateTo || transactionDate <= new Date(`${dateTo}T23:59:59`)

      return matchesStatus && matchesType && matchesFrom && matchesTo
    })
  }, [dateFrom, dateTo, statusFilter, typeFilter])

  const handleFilterChange = (sectionId: string, values: string[]) => {
    if (sectionId === 'status') {
      setStatusFilter(values)
      return
    }

    if (sectionId === 'type') {
      setTypeFilter(values)
    }
  }

  const clearFilters = () => {
    setStatusFilter([])
    setTypeFilter([])
    setDateFrom('')
    setDateTo('')
  }

  const activeFilterCount =
    statusFilter.length +
    typeFilter.length +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0)

  const handleDownloadClick = () => {
    const rows = filteredTransactions.map((transaction) => ({
      'Transaction ID': transaction.id,
      Investor: transaction.investorName,
      Type: investmentTypeLabels[transaction.type],
      Asset: transaction.assetName,
      Amount: transaction.amount,
      Quantity: transaction.quantity,
      Status: transaction.status,
      Date: new Date(transaction.createdAt).toLocaleString('en-IN'),
    }))

    const headers = Object.keys(rows[0] ?? {
      'Transaction ID': '',
      Investor: '',
      Type: '',
      Asset: '',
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

  const columns: Column<Transaction>[] = [
    {
      key: 'id',
      header: 'Transaction ID',
      render: (row) => <span className="font-mono text-sm text-gray-900">{row.id}</span>,
    },
    {
      key: 'investorName',
      header: 'Investor',
    },
    {
      key: 'type',
      header: 'Type',
      render: (row) => (
        <Badge variant="outline" className="border-blue-200 bg-blue-50 text-blue-700">
          {investmentTypeLabels[row.type]}
        </Badge>
      ),
    },
    {
      key: 'assetName',
      header: 'Asset',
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
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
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
              href: `/transactions/${row.id}`,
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
            <p className="text-sm text-gray-600">Completed</p>
            <p className="mt-1 text-2xl font-semibold text-green-600">
              {transactions.filter((t) => t.status === 'completed').length}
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
            data={filteredTransactions}
            columns={columns}
            searchPlaceholder="Search transactions..."
            showDownloadButton
            onDownloadClick={handleDownloadClick}
            toolbarActions={
              <TableFilterPopover
                sections={transactionFilterSections}
                selectedValues={{ status: statusFilter, type: typeFilter }}
                onSelectionChange={handleFilterChange}
                onClear={clearFilters}
                buttonLabel="Filter"
                activeFilterCount={activeFilterCount}
                extraContent={
                  <div className="space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                      Date Range
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="transaction-date-from" className="text-xs font-medium text-slate-600">
                          From
                        </Label>
                        <Input
                          id="transaction-date-from"
                          type="date"
                          value={dateFrom}
                          onChange={(event) => setDateFrom(event.target.value)}
                          className="h-11 bg-white"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="transaction-date-to" className="text-xs font-medium text-slate-600">
                          To
                        </Label>
                        <Input
                          id="transaction-date-to"
                          type="date"
                          value={dateTo}
                          onChange={(event) => setDateTo(event.target.value)}
                          className="h-11 bg-white"
                        />
                      </div>
                    </div>
                  </div>
                }
              />
            }
          />
        </CardContent>
      </Card>
    </div>
  )
}
