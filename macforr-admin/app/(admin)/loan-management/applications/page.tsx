'use client'

import { useCallback, useEffect, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import toast from 'react-hot-toast'

import DataTable, { Column } from '@/components/DataTable'
import { StatusBadge } from '@/components/StatusBadge'
import TableActionMenu from '@/components/TableActionMenu'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { listLoanApplications, listLoans } from '@/services/admin-api/loans'
import type { AdminLoan, AdminLoanApplication } from '@/types/loans'
import { cn } from '@/lib/utils'

const statusTabs = [
  { key: '', label: 'All' },
  { key: 'applied', label: 'Applied' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'approved', label: 'Approved' },
  { key: 'rejected', label: 'Rejected' },
  { key: 'disbursed', label: 'Disbursed' },
] as const

function formatMoney(value?: number | null) {
  if (value == null) return '—'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)
}

function formatDate(value?: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export default function LoanApplicationsPage() {
  const searchParams = useSearchParams()
  const initialLoanId = searchParams.get('loanId') || ''

  const [applications, setApplications] = useState<AdminLoanApplication[]>([])
  const [loanOptions, setLoanOptions] = useState<AdminLoan[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [loanId, setLoanId] = useState(initialLoanId)
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 })

  const totalPages = Math.max(
    1,
    Math.ceil(pagination.total / Math.max(1, pagination.limit))
  )

  useEffect(() => {
    async function loadOptions() {
      try {
        const response = await listLoans({ limit: 100 })
        setLoanOptions(response.data.items)
      } catch {
        // Filter still works without options.
      }
    }

    void loadOptions()
  }, [])

  const loadApplications = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await listLoanApplications({
        search,
        status,
        loanId: loanId || undefined,
        page,
        limit: 10,
      })
      setApplications(response.data.items)
      setPagination(response.data.pagination)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to fetch loan applications.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [loanId, page, search, status])

  useEffect(() => {
    void loadApplications()
  }, [loadApplications])

  const columns: Column<AdminLoanApplication>[] = [
    {
      key: 'applicantName',
      header: 'Applicant',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.applicantName || '—'}</p>
          <p className="text-sm text-slate-500">{row.email || '—'}</p>
        </div>
      ),
    },
    {
      key: 'loanTitle',
      header: 'Loan Product',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.loanTitle || '—'}</p>
          <p className="text-sm text-slate-500">{row.company || row.companyName || '—'}</p>
        </div>
      ),
    },
    {
      key: 'requestedAmount',
      header: 'Amount',
      render: (row) => formatMoney(row.requestedAmount),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'appliedAt',
      header: 'Applied',
      render: (row) => (
        <span className="text-sm text-slate-600">{formatDate(row.appliedAt)}</span>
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
              label: 'Review',
              href: `/loan-management/applications/${row.id}`,
            },
            {
              label: 'View loan',
              href: `/loan-management/${row.loanId}`,
            },
          ]}
        />
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Loan Applications</h1>
        <p className="text-sm text-slate-500">
          Review and update application status from the live API.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {statusTabs.map((tab) => (
          <button
            key={tab.key || 'all'}
            type="button"
            onClick={() => {
              setStatus(tab.key)
              setPage(1)
            }}
            className={cn(
              'rounded-full border px-4 py-1.5 text-sm transition',
              status === tab.key
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Applications</CardTitle>
          <select
            value={loanId}
            onChange={(event) => {
              setLoanId(event.target.value)
              setPage(1)
            }}
            className="h-10 rounded-xl border border-slate-200 px-3 text-sm text-slate-700"
          >
            <option value="">All loan products</option>
            {loanOptions.map((loan) => (
              <option key={loan.id} value={loan.id}>
                {loan.title}
              </option>
            ))}
          </select>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            data={applications}
            columns={columns}
            showSearch
            searchPlaceholder="Search applicant, email, company, reference..."
            searchValue={search}
            onSearchValueChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            disableClientSearch
            disableClientPagination
            emptyMessage={
              isLoading ? 'Loading applications...' : 'No loan applications found.'
            }
          />

          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <p className="text-sm text-slate-500">
              Page {pagination.page} of {totalPages} • {pagination.total} total
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1 || isLoading}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages || isLoading}
                onClick={() => setPage((current) => current + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
