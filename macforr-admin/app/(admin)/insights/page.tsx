'use client'

import { useCallback, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, PlusCircle } from 'lucide-react'
import toast from 'react-hot-toast'

import DataTable, { Column } from '@/components/DataTable'
import TableActionMenu from '@/components/TableActionMenu'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { deleteInsight, listInsights } from '@/services/admin-api/insights'
import type { Insight } from '@/types/insights'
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

export default function InsightsPage() {
  const router = useRouter()
  const [insights, setInsights] = useState<Insight[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 })
  const [insightToDelete, setInsightToDelete] = useState<Insight | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  const totalPages = Math.max(1, Math.ceil(pagination.total / Math.max(1, pagination.limit)))

  const loadInsights = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await listInsights({ search, page })
      setInsights(response.data.items)
      setPagination(response.data.pagination)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to fetch insights.')
    } finally {
      setIsLoading(false)
    }
  }, [page, search])

  useEffect(() => {
    void loadInsights()
  }, [loadInsights])

  const confirmDelete = async () => {
    if (!insightToDelete) return
    try {
      await deleteInsight(String(insightToDelete.id))
      toast.success('Insight deleted successfully.')
      setDeleteDialogOpen(false)
      setInsightToDelete(null)
      await loadInsights()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to delete insight.')
    }
  }

  const columns: Column<Insight>[] = [
    {
      key: 'title',
      header: 'Insight',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.title}</p>
          <p className="text-sm text-slate-500">{row.summary || '—'}</p>
        </div>
      ),
    },
    {
      key: 'companyName',
      header: 'Company',
      render: (row) => <span className="text-sm text-slate-600">{row.companyName || '—'}</span>,
    },
    {
      key: 'unlistedShareName',
      header: 'Unlisted Share',
      render: (row) => (
        <span className="text-sm text-slate-600">{row.unlistedShareName || '—'}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge className={row.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}>
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'isFeatured',
      header: 'Featured',
      render: (row) => (
        <Badge variant="outline">{row.isFeatured ? 'Yes' : 'No'}</Badge>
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
            { label: 'Edit', onSelect: () => router.push(`/insights/${row.id}/edit`) },
            {
              label: 'Delete',
              onSelect: () => {
                setInsightToDelete(row)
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
          <CardTitle>Insights</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            data={insights}
            columns={columns}
            showSearch
            searchPlaceholder="Search insights..."
            searchValue={search}
            onSearchValueChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            disableClientSearch
            disableClientPagination
            primaryActionLabel="Add Insight"
            primaryActionIcon={<PlusCircle className="h-4 w-4" />}
            onPrimaryActionClick={() => router.push('/insights/add')}
            showActiveButton={false}
            showDownloadButton={false}
            showFilterButton={false}
            emptyMessage={isLoading ? 'Loading insights...' : 'No insights found.'}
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
            <AlertDialogTitle>Delete insight?</AlertDialogTitle>
            <AlertDialogDescription>
              This will remove {insightToDelete?.title} from the feed.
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
