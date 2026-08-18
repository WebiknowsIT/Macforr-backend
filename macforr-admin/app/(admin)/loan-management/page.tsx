'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Banknote, CheckCircle, ChevronLeft, ChevronRight, Clock, FileText } from 'lucide-react'
import toast from 'react-hot-toast'

import DataTable, { Column } from '@/components/DataTable'
import { StatusBadge } from '@/components/StatusBadge'
import TableActionMenu from '@/components/TableActionMenu'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { deleteLoan, listLoans } from '@/services/admin-api/loans'
import type { AdminLoan } from '@/types/loans'
import { resolveUploadUrl } from '@/lib/resolve-upload-url'

function formatMoney(value?: number | null) {
  if (value == null) return '—'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)
}

export default function LoanManagement() {
  const router = useRouter()
  const [loans, setLoans] = useState<AdminLoan[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 })
  const [loanToDelete, setLoanToDelete] = useState<AdminLoan | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  const totalPages = Math.max(
    1,
    Math.ceil(pagination.total / Math.max(1, pagination.limit))
  )

  const loadLoans = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await listLoans({ search, page, limit: 10 })
      setLoans(response.data.items)
      setPagination(response.data.pagination)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to fetch loans.')
    } finally {
      setIsLoading(false)
    }
  }, [page, search])

  useEffect(() => {
    void loadLoans()
  }, [loadLoans])

  const stats = useMemo(
    () => ({
      total: pagination.total,
      active: loans.filter((loan) => loan.status === 'active').length,
      draft: loans.filter((loan) => loan.status === 'draft' || loan.status === 'inactive').length,
      applications: loans.reduce((sum, loan) => sum + (loan.applications || 0), 0),
    }),
    [loans, pagination.total]
  )

  const confirmDelete = async () => {
    if (!loanToDelete) return

    try {
      const response = await deleteLoan(loanToDelete.id)
      toast.success(response.message || 'Loan product deleted successfully.')
      setDeleteDialogOpen(false)
      setLoanToDelete(null)
      await loadLoans()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to delete loan.')
    }
  }

  const columns: Column<AdminLoan>[] = [
    {
      key: 'title',
      header: 'Loan Product',
      render: (row) => (
        <div className="flex items-center gap-3">
          {row.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={resolveUploadUrl(row.logoUrl)}
              alt=""
              className="h-10 w-10 rounded-lg border border-slate-200 object-contain bg-white"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50 text-[10px] text-slate-400">
              N/A
            </div>
          )}
          <div>
            <p className="font-medium text-slate-900">{row.title}</p>
            <p className="text-sm text-slate-500">
              {[row.category, row.companyName].filter(Boolean).join(' • ') || '—'}
            </p>
          </div>
        </div>
      ),
    },
    {
      key: 'maxFunding',
      header: 'Max Funding',
      render: (row) => (
        <span className="text-sm text-slate-700">
          {row.fundingText || formatMoney(row.maxFunding)}
        </span>
      ),
    },
    {
      key: 'interestRate',
      header: 'Interest Rate',
      render: (row) => (
        <span className="text-sm text-slate-700">
          {row.interestRate != null ? `${row.interestRate}%` : '—'}
        </span>
      ),
    },
    {
      key: 'tenureMonths',
      header: 'Tenure',
      render: (row) => (
        <span className="text-sm text-slate-700">
          {row.tenureMonths != null ? `${row.tenureMonths} months` : '—'}
        </span>
      ),
    },
    {
      key: 'applications',
      header: 'Applications',
      render: (row) => (
        <span className="font-medium text-slate-900">{row.applications ?? 0}</span>
      ),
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
              label: 'View',
              href: `/loan-management/${row.id}`,
            },
            {
              label: 'Edit',
              href: `/loan-management/${row.id}/edit`,
            },
            {
              label: 'Applications',
              href: `/loan-management/applications?loanId=${row.id}`,
            },
            {
              label: 'Delete',
              onSelect: () => {
                setLoanToDelete(row)
                setDeleteDialogOpen(true)
              },
              destructive: true,
              separatorBefore: true,
            },
          ]}
        />
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Loan Management</h1>
          <p className="text-sm text-slate-500">
            Manage loan products and review applications from the live API.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={() => router.push('/loan-management/applications')}
        >
          <FileText className="mr-2 h-4 w-4" />
          Applications
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Banknote className="h-5 w-5 text-blue-600" />
              <div>
                <p className="text-sm text-gray-600">Loan Products</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <CheckCircle className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm text-gray-600">Active (this page)</p>
                <p className="text-2xl font-semibold text-green-600">{stats.active}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Clock className="h-5 w-5 text-orange-600" />
              <div>
                <p className="text-sm text-gray-600">Draft / Inactive</p>
                <p className="text-2xl font-semibold text-orange-600">{stats.draft}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Applications (this page)</p>
            <p className="mt-1 text-2xl font-semibold text-gray-900">{stats.applications}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Loan Products</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            data={loans}
            columns={columns}
            showSearch
            searchPlaceholder="Search loan products..."
            searchValue={search}
            onSearchValueChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            disableClientSearch
            disableClientPagination
            showAddLoanButton
            onAddLoanClick={() => router.push('/loan-management/add')}
            emptyMessage={isLoading ? 'Loading loan products...' : 'No loan products found.'}
          />

          <div className="mt-4 flex items-center justify-between">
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

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete loan product?</AlertDialogTitle>
            <AlertDialogDescription>
              This will soft-delete <strong>{loanToDelete?.title}</strong>. Existing applications
              remain available under Applications.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmDelete()}>Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
