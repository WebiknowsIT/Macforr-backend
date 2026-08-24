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
import {
  deleteLookupMaster,
  listLookupMasters,
  type LookupMasterResource,
} from '@/services/admin-api/lookup-masters'
import type { LookupMaster } from '@/types/masters'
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

export type LookupMasterConfig = {
  resource: LookupMasterResource
  title: string
  singular: string
  listPath: string
  showIndustry?: boolean
  showCategory?: boolean
  showState?: boolean
}

type LookupMasterListPageProps = {
  config: LookupMasterConfig
}

export default function LookupMasterListPage({ config }: LookupMasterListPageProps) {
  const [items, setItems] = useState<LookupMaster[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 })
  const [itemToDelete, setItemToDelete] = useState<LookupMaster | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const showLoader = useMinimumLoading(isLoading && items.length === 0)

  const totalPages = Math.max(
    1,
    Math.ceil(pagination.total / Math.max(1, pagination.limit))
  )

  const loadItems = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await listLookupMasters(config.resource, { search, page })
      setItems(response.data.items)
      setPagination(response.data.pagination)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : `Unable to fetch ${config.title.toLowerCase()}.`
      )
    } finally {
      setIsLoading(false)
    }
  }, [config.resource, config.title, page, search])

  useEffect(() => {
    void loadItems()
  }, [loadItems])

  const confirmDelete = async () => {
    if (!itemToDelete) return

    try {
      const response = await deleteLookupMaster(config.resource, String(itemToDelete.id))
      toast.success(response.message || `${config.singular} deleted successfully.`)
      setDeleteDialogOpen(false)
      setItemToDelete(null)
      await loadItems()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : `Unable to delete ${config.singular.toLowerCase()}.`
      )
    }
  }

  const columns: Column<LookupMaster>[] = [
    {
      key: 'name',
      header: config.singular,
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.name}</p>
          <p className="text-sm text-slate-500">{row.slug}</p>
        </div>
      ),
    },
    ...(config.showCategory || config.showIndustry
      ? [
          {
            key: 'category_name',
            header: 'Industry Category',
            render: (row: LookupMaster) => (
              <span className="text-sm text-slate-600">
                {row.category_name || row.industry_name || '—'}
              </span>
            ),
          } as Column<LookupMaster>,
        ]
      : []),
    ...(config.showState
      ? [
          {
            key: 'state_name',
            header: 'State',
            render: (row: LookupMaster) => (
              <span className="text-sm text-slate-600">{row.state_name || '—'}</span>
            ),
          } as Column<LookupMaster>,
        ]
      : []),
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
              href: `${config.listPath}/${row.id}/edit`,
            },
            {
              label: 'Delete',
              onSelect: () => {
                setItemToDelete(row)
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
          <CardTitle>{config.title}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            data={items}
            columns={columns}
            showSearch
            searchPlaceholder={`Search ${config.title.toLowerCase()}...`}
            searchValue={search}
            onSearchValueChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            disableClientSearch
            disableClientPagination
            primaryActionLabel={`Add ${config.singular}`}
            primaryActionIcon={<PlusCircle className="h-4 w-4" />}
            primaryActionHref={`${config.listPath}/add`}
            showActiveButton={false}
            showDownloadButton={false}
            showFilterButton={false}
            emptyMessage={
              isLoading
                ? `Loading ${config.title.toLowerCase()}...`
                : `No ${config.title.toLowerCase()} found.`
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

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {config.singular.toLowerCase()}?</AlertDialogTitle>
            <AlertDialogDescription>
              This will deactivate {itemToDelete?.name}. Items linked to corporates cannot be
              deleted.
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
