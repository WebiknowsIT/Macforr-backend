'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import toast from 'react-hot-toast'

import DataTable, { Column } from '@/components/DataTable'
import { StatusBadge } from '@/components/StatusBadge'
import TableActionMenu from '@/components/TableActionMenu'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  listCorporateCardApplications,
  listCorporateCardOptions,
} from '@/services/admin-api/corporate-cards'
import type {
  ApplicationStatusCounts,
  CorporateCardApplication,
  CorporateCardOption,
} from '@/types/corporate-cards'
import { cn } from '@/lib/utils'

const statusTabs = [
  { key: '', label: 'All' },
  { key: 'applied', label: 'Applied' },
  { key: 'under_review', label: 'Under Review' },
  { key: 'assigned', label: 'Assigned' },
  { key: 'rejected', label: 'Rejected' },
] as const

function formatDate(value?: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export default function CorporateCardApplicationsPage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const initialCardId = searchParams.get('cardId') || ''

  const [applications, setApplications] = useState<CorporateCardApplication[]>([])
  const [cardOptions, setCardOptions] = useState<CorporateCardOption[]>([])
  const [statusCounts, setStatusCounts] = useState<ApplicationStatusCounts>({
    all: 0,
    applied: 0,
    under_review: 0,
    assigned: 0,
    rejected: 0,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [cardId, setCardId] = useState(initialCardId)
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 })

  const totalPages = Math.max(
    1,
    Math.ceil(pagination.total / Math.max(1, pagination.limit))
  )

  useEffect(() => {
    async function loadOptions() {
      try {
        const response = await listCorporateCardOptions()
        setCardOptions(response.data)
      } catch {
        // Card filter is optional; list still works without options.
      }
    }

    void loadOptions()
  }, [])

  const loadApplications = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await listCorporateCardApplications({
        search,
        status: status || undefined,
        cardId: cardId || undefined,
        page,
      })
      setApplications(response.data.items)
      setStatusCounts(response.data.statusCounts)
      setPagination(response.data.pagination)
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : 'Unable to fetch corporate card applications.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [cardId, page, search, status])

  useEffect(() => {
    void loadApplications()
  }, [loadApplications])

  const columns: Column<CorporateCardApplication>[] = [
    {
      key: 'referenceCode',
      header: 'Reference',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.referenceCode || `#${row.id}`}</p>
          <p className="text-sm text-slate-500">{formatDate(row.appliedAt)}</p>
        </div>
      ),
    },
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
      key: 'companyName',
      header: 'Company',
      render: (row) => (
        <div>
          <p className="text-sm text-slate-900">{row.companyName || '—'}</p>
          <p className="text-sm text-slate-500">
            {row.bank ? `${row.bank} — ${row.subtitle}` : '—'}
          </p>
        </div>
      ),
    },
    {
      key: 'creditLimit',
      header: 'Credit Limit',
      render: (row) => <span className="text-sm text-slate-600">{row.creditLimit || '—'}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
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
              onSelect: () => router.push(`/corporate-cards/applications/${row.id}`),
            },
          ]}
        />
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Card Applications</h1>
          <p className="text-sm text-slate-500">
            Review corporate card requests and assign or reject applications.
          </p>
        </div>
        <Button variant="outline" onClick={() => router.push('/corporate-cards')}>
          Back to Cards
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {statusTabs.map((tab) => {
          const count =
            tab.key === ''
              ? statusCounts.all
              : statusCounts[tab.key as keyof ApplicationStatusCounts]

          return (
            <button
              key={tab.key || 'all'}
              type="button"
              onClick={() => {
                setStatus(tab.key)
                setPage(1)
              }}
              className={cn(
                'rounded-full border px-4 py-2 text-sm transition-colors',
                status === tab.key
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              )}
            >
              {tab.label} ({count})
            </button>
          )
        })}
      </div>

      <Card>
        <CardHeader className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>Applications</CardTitle>
          {cardOptions.length > 0 ? (
            <select
              value={cardId}
              onChange={(event) => {
                setCardId(event.target.value)
                setPage(1)
              }}
              className="rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700"
            >
              <option value="">All card products</option>
              {cardOptions.map((option) => (
                <option key={option.id} value={String(option.id)}>
                  {option.label}
                </option>
              ))}
            </select>
          ) : null}
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            data={applications}
            columns={columns}
            showSearch
            searchPlaceholder="Search applications..."
            searchValue={search}
            onSearchValueChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            disableClientSearch
            disableClientPagination
            showActiveButton={false}
            showDownloadButton={false}
            showFilterButton={false}
            emptyMessage={
              isLoading ? 'Loading applications...' : 'No applications found.'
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
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-slate-200 disabled:opacity-50"
                disabled={page >= totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
