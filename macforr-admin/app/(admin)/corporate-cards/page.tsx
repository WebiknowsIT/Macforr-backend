'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, CreditCard, FileText, PlusCircle, Users } from 'lucide-react'
import toast from 'react-hot-toast'

import DataTable, { Column } from '@/components/DataTable'
import { StatusBadge } from '@/components/StatusBadge'
import TableActionMenu from '@/components/TableActionMenu'
import { Badge } from '@/components/ui/badge'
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
import {
  deleteCorporateCard,
  listCorporateCards,
} from '@/services/admin-api/corporate-cards'
import type { CorporateCard } from '@/types/corporate-cards'

export default function CorporateCardsPage() {
  const router = useRouter()
  const [cards, setCards] = useState<CorporateCard[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0 })
  const [cardToDelete, setCardToDelete] = useState<CorporateCard | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  const totalPages = Math.max(
    1,
    Math.ceil(pagination.total / Math.max(1, pagination.limit))
  )

  const loadCards = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await listCorporateCards({ search, page })
      setCards(response.data.items)
      setPagination(response.data.pagination)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to fetch corporate cards.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [page, search])

  useEffect(() => {
    void loadCards()
  }, [loadCards])

  const stats = useMemo(() => {
    return {
      total: pagination.total,
      active: cards.filter((card) => card.status === 'active').length,
      applications: cards.reduce((sum, card) => sum + (card.applications || 0), 0),
      assigned: cards.reduce((sum, card) => sum + (card.assignedCount || 0), 0),
    }
  }, [cards, pagination.total])

  const confirmDelete = async () => {
    if (!cardToDelete) return

    try {
      const response = await deleteCorporateCard(String(cardToDelete.id))
      toast.success(response.message || 'Corporate card deleted successfully.')
      setDeleteDialogOpen(false)
      setCardToDelete(null)
      await loadCards()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to delete corporate card.'
      )
    }
  }

  const columns: Column<CorporateCard>[] = [
    {
      key: 'bank',
      header: 'Card Product',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">
            {row.bank}
            {row.recommended ? (
              <Badge className="ml-2 bg-violet-50 text-violet-700">Recommended</Badge>
            ) : null}
          </p>
          <p className="text-sm text-slate-500">{row.subtitle}</p>
        </div>
      ),
    },
    {
      key: 'creditLimit',
      header: 'Credit Limit',
      render: (row) => <span className="text-sm text-slate-600">{row.creditLimit || '—'}</span>,
    },
    {
      key: 'annualFee',
      header: 'Annual Fee',
      render: (row) => <span className="text-sm text-slate-600">{row.annualFee || '—'}</span>,
    },
    {
      key: 'applications',
      header: 'Applications',
      render: (row) => (
        <span className="font-medium text-slate-900">{row.applications ?? 0}</span>
      ),
    },
    {
      key: 'assignedCount',
      header: 'Assigned',
      render: (row) => (
        <span className="font-medium text-emerald-700">{row.assignedCount ?? 0}</span>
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
              label: 'Edit',
              onSelect: () => router.push(`/corporate-cards/${row.id}/edit`),
            },
            {
              label: 'Applications',
              onSelect: () =>
                router.push(`/corporate-cards/applications?cardId=${row.id}`),
            },
            {
              label: 'Delete',
              onSelect: () => {
                setCardToDelete(row)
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
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Corporate Cards</h1>
          <p className="text-sm text-slate-500">
            Manage card products and review corporate applications.
          </p>
        </div>
        <Button variant="outline" onClick={() => router.push('/corporate-cards/applications')}>
          View Applications
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <CreditCard className="h-5 w-5 text-blue-600" />
              <div>
                <p className="text-sm text-gray-600">Card Products</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <FileText className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm text-gray-600">Active on Page</p>
                <p className="text-2xl font-semibold text-green-600">{stats.active}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-orange-600" />
              <div>
                <p className="text-sm text-gray-600">Applications</p>
                <p className="text-2xl font-semibold text-orange-600">{stats.applications}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Cards Assigned</p>
            <p className="mt-1 text-2xl font-semibold text-emerald-600">{stats.assigned}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Card Products</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            data={cards}
            columns={columns}
            showSearch
            searchPlaceholder="Search cards..."
            searchValue={search}
            onSearchValueChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            disableClientSearch
            disableClientPagination
            primaryActionLabel="Add Card"
            primaryActionIcon={<PlusCircle className="h-4 w-4" />}
            onPrimaryActionClick={() => router.push('/corporate-cards/add')}
            showActiveButton={false}
            showDownloadButton={false}
            showFilterButton={false}
            emptyMessage={isLoading ? 'Loading corporate cards...' : 'No corporate cards found.'}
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
            <AlertDialogTitle>Delete corporate card?</AlertDialogTitle>
            <AlertDialogDescription>
              This will deactivate {cardToDelete?.bank} — {cardToDelete?.subtitle}.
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
