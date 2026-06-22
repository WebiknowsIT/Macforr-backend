'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, PlusCircle } from 'lucide-react'
import toast from 'react-hot-toast'

import DataTable, { Column } from '@/components/DataTable'
import TableActionMenu from '@/components/TableActionMenu'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  deleteUnlistedShare,
  listUnlistedShares,
} from '@/services/admin-api/unlisted-shares'
import type { UnlistedShare } from '@/types/unlisted-shares'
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

export default function UnlistedSharesPage() {
  const router = useRouter()
  const [shares, setShares] = useState<UnlistedShare[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 })
  const [shareToDelete, setShareToDelete] = useState<UnlistedShare | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  const totalPages = Math.max(
    1,
    Math.ceil(pagination.total / Math.max(1, pagination.limit))
  )

  const loadShares = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await listUnlistedShares({ search, page, type: 'unlisted_share' })
      setShares(response.data.items)
      setPagination(response.data.pagination)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to fetch unlisted shares.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [page, search])

  useEffect(() => {
    void loadShares()
  }, [loadShares])

  const confirmDelete = async () => {
    if (!shareToDelete) return
    try {
      await deleteUnlistedShare(String(shareToDelete.id))
      toast.success('Unlisted share deleted successfully.')
      setDeleteDialogOpen(false)
      setShareToDelete(null)
      await loadShares()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to delete unlisted share.'
      )
    }
  }

  const columns: Column<UnlistedShare>[] = [
    {
      key: 'name',
      header: 'Unlisted Share',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.name}</p>
          <p className="text-sm text-slate-500">{row.companyName || '—'}</p>
        </div>
      ),
    },
    {
      key: 'sectorName',
      header: 'Sector',
      render: (row) => (
        <span className="text-sm text-slate-600">{row.sectorName || '—'}</span>
      ),
    },
    {
      key: 'price',
      header: 'Price',
      render: (row) => (
        <span className="text-sm font-medium text-slate-900">
          ₹{row.price.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
        </span>
      ),
    },
    {
      key: 'minPurchaseQty',
      header: 'Min qty',
      render: (row) => (
        <span className="text-sm text-slate-600">{row.minPurchaseQty}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge
          className={
            row.status === 'active'
              ? 'bg-emerald-50 text-emerald-700'
              : 'bg-slate-100 text-slate-600'
          }
        >
          {row.status}
        </Badge>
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
              label: 'Edit',
              onSelect: () => router.push(`/masters/unlisted-shares/${row.id}/edit`),
            },
            {
              label: 'Delete',
              onSelect: () => {
                setShareToDelete(row)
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
      <Card>
        <CardHeader>
          <CardTitle>Unlisted Shares</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            data={shares}
            columns={columns}
            showSearch
            searchPlaceholder="Search unlisted shares..."
            searchValue={search}
            onSearchValueChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            disableClientSearch
            disableClientPagination
            primaryActionLabel="Add Unlisted Share"
            primaryActionIcon={<PlusCircle className="h-4 w-4" />}
            onPrimaryActionClick={() => router.push('/masters/unlisted-shares/add')}
            showActiveButton={false}
            showDownloadButton={false}
            showFilterButton={false}
            emptyMessage={isLoading ? 'Loading unlisted shares...' : 'No unlisted shares found.'}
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

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete unlisted share?</AlertDialogTitle>
            <AlertDialogDescription>
              This will deactivate {shareToDelete?.name}.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmDelete()}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
