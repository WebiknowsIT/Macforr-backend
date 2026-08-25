'use client'

import { useCallback, useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, PlusCircle } from 'lucide-react'
import toast from 'react-hot-toast'

import DataTable, { Column } from '@/components/DataTable'
import TableActionMenu from '@/components/TableActionMenu'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PageLoader } from '@/components/ui/page-loader'
import { useMinimumLoading } from '@/hooks/use-minimum-loading'
import { deleteSector, listSectors } from '@/services/admin-api/sectors'
import type { Sector } from '@/types/masters'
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

export default function SectorsPage() {
  const [sectors, setSectors] = useState<Sector[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 })
  const [sectorToDelete, setSectorToDelete] = useState<Sector | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const showLoader = useMinimumLoading(isLoading && sectors.length === 0)

  const totalPages = Math.max(
    1,
    Math.ceil(pagination.total / Math.max(1, pagination.limit))
  )

  const loadSectors = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await listSectors({ search, page })
      setSectors(response.data.items)
      setPagination(response.data.pagination)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to fetch sectors.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [page, search])

  useEffect(() => {
    void loadSectors()
  }, [loadSectors])

  const confirmDelete = async () => {
    if (!sectorToDelete) return

    try {
      const response = await deleteSector(String(sectorToDelete.id))
      toast.success(response.message || 'Sector deleted successfully.')
      setDeleteDialogOpen(false)
      setSectorToDelete(null)
      await loadSectors()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to delete sector.'
      )
    }
  }

  const columns: Column<Sector>[] = [
    {
      key: 'name',
      header: 'Sector',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.name}</p>
          <p className="text-sm text-slate-500">{row.slug}</p>
        </div>
      ),
    },
    {
      key: 'display_order',
      header: 'Order',
      render: (row) => <span className="text-sm text-slate-600">{row.display_order}</span>,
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
              href: `/masters/sectors/${row.id}/edit`,
            },
            {
              label: 'Delete',
              onSelect: () => {
                setSectorToDelete(row)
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

  if (showLoader) {
    return <PageLoader />
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Sectors</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            data={sectors}
            columns={columns}
            showSearch
            searchPlaceholder="Search sectors..."
            searchValue={search}
            onSearchValueChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            disableClientSearch
            disableClientPagination
            primaryActionLabel="Add Sector"
            primaryActionIcon={<PlusCircle className="h-4 w-4" />}
            primaryActionHref="/masters/sectors/add"
            showActiveButton={false}
            showDownloadButton={false}
            showFilterButton={false}
            emptyMessage={isLoading ? 'Loading sectors...' : 'No sectors found.'}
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
            <AlertDialogTitle>Delete sector?</AlertDialogTitle>
            <AlertDialogDescription>
              This will deactivate {sectorToDelete?.name}. Sectors linked to companies cannot be deleted.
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
