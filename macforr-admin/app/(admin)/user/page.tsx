'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import toast from 'react-hot-toast'

import DataTable, { Column } from '@/components/DataTable'
import TableActionMenu from '@/components/TableActionMenu'
import TableFilterPopover, {
  type TableFilterSection,
} from '@/components/TableFilterPopover'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { deleteSystemUser, listSystemUsers } from '@/services/admin-api/system-users'
import type {
  SystemUser,
  SystemUserRole,
  SystemUserStatus,
} from '@/types/system-users'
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

type UserFilters = {
  role: string[]
}

const initialFilters: UserFilters = {
  role: [],
}

export default function UserManagement() {
  const router = useRouter()
  const [users, setUsers] = useState<SystemUser[]>([])
  const [availableRoles, setAvailableRoles] = useState<SystemUserRole[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
  })
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [filters, setFilters] = useState<UserFilters>(initialFilters)
  const [userToDelete, setUserToDelete] = useState<SystemUser | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)
  const totalPages = Math.max(
    1,
    Math.ceil(pagination.total / Math.max(1, pagination.limit))
  )

  const userFilterSections = useMemo<TableFilterSection[]>(
    () => [
      {
        id: 'role',
        label: 'Roles',
        options: availableRoles.map((role) => ({
          label: role.replace('_', ' '),
          value: role,
        })),
      },
    ],
    [availableRoles]
  )

  const loadUsers = useCallback(async () => {
    setIsLoading(true)

    try {
      const response = await listSystemUsers({
        search,
        role: filters.role[0] || '',
        dateFrom,
        dateTo,
        page,
      })

      setUsers(response.data.items)
      setAvailableRoles(response.data.roles)
      setPagination(response.data.pagination)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to fetch system users.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [dateFrom, dateTo, filters.role, page, search])

  useEffect(() => {
    void loadUsers()
  }, [loadUsers])

  const handleDeleteUser = (user: SystemUser) => {
    setUserToDelete(user)
    setDeleteDialogOpen(true)
  }

  const confirmDelete = async () => {
    if (!userToDelete) {
      return
    }

    try {
      const response = await deleteSystemUser(userToDelete.id)
      toast.success(response.message || 'User deleted successfully.')
      setDeleteDialogOpen(false)
      setUserToDelete(null)
      await loadUsers()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to delete user right now.'
      )
    }
  }

  const handleFilterChange = (sectionId: string, values: string[]) => {
    if (sectionId === 'role') {
      setFilters((current) => ({
        ...current,
        role: values,
      }))
      setPage(1)
    }
  }

  const clearFilters = () => {
    setFilters(initialFilters)
    setDateFrom('')
    setDateTo('')
    setPage(1)
  }

  const columns: Column<SystemUser>[] = [
    {
      key: 'name',
      header: 'User',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.name}</p>
          <p className="text-sm text-slate-500">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Contact',
      render: (row) => <span className="text-sm text-slate-600">{row.phone}</span>,
    },
    {
      key: 'role',
      header: 'Role',
      render: (row) => (
        <Badge variant="secondary" className="bg-slate-100 text-slate-700">
          {row.role}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge className={getStatusBadgeClasses(row.status)}>{row.status}</Badge>
      ),
    },
    {
      key: 'created_at',
      header: 'Created At',
      render: (row) => (
        <span className="text-sm text-slate-600">
          {new Date(row.created_at).toLocaleString()}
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
              label: 'Edit',
              onSelect: () => router.push(`/user/${row.id}/edit`),
            },
            {
              label: 'Permissions',
              onSelect: () =>
                router.push(`/rbac/user-overrides?userId=${encodeURIComponent(row.id)}`),
            },
            {
              label: 'Delete',
              onSelect: () => handleDeleteUser(row),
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
          <CardTitle>All System Users</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <DataTable
            data={users}
            columns={columns}
            showSearch
            searchPlaceholder="Search users by name or email..."
            searchValue={search}
            onSearchValueChange={(value) => {
              setSearch(value)
              setPage(1)
            }}
            disableClientSearch
            disableClientPagination
            showAddUserButton
            showActiveButton={false}
            showDownloadButton={false}
            showFilterButton={false}
            emptyMessage={isLoading ? 'Loading users...' : 'No users found.'}
            toolbarActions={
              <TableFilterPopover
                sections={userFilterSections}
                selectedValues={filters}
                onSelectionChange={handleFilterChange}
                onClear={clearFilters}
                buttonLabel="Filter"
                activeFilterCount={
                  filters.role.length +
                  (dateFrom ? 1 : 0) +
                  (dateTo ? 1 : 0)
                }
                extraContent={
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                        Date From
                      </p>
                      <Input
                        type="date"
                        value={dateFrom}
                        onChange={(event) => {
                          setDateFrom(event.target.value)
                          setPage(1)
                        }}
                      />
                    </div>
                    <div className="space-y-3">
                      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                        Date To
                      </p>
                      <Input
                        type="date"
                        value={dateTo}
                        onChange={(event) => {
                          setDateTo(event.target.value)
                          setPage(1)
                        }}
                      />
                    </div>
                  </div>
                }
              />
            }
            onAddUserClick={() => router.push('/user/add')}
          />

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <span>
              Showing {users.length === 0 ? 0 : (pagination.page - 1) * pagination.limit + 1}-
              {Math.min(pagination.page * pagination.limit, pagination.total)} out of{' '}
              {pagination.total}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 disabled:opacity-50"
                disabled={pagination.page <= 1 || isLoading}
                onClick={() => setPage(Math.max(1, pagination.page - 1))}
                aria-label="Previous page"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="px-2 text-sm text-slate-500">
                Page {pagination.page} of {totalPages}
              </span>
              <button
                type="button"
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-slate-700 disabled:opacity-50"
                disabled={isLoading || pagination.page >= totalPages}
                onClick={() => setPage(pagination.page + 1)}
                aria-label="Next page"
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
            <AlertDialogTitle>Delete User</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete {userToDelete?.name}? This action cannot
              be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-red-600 hover:bg-red-700"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function getStatusBadgeClasses(status: SystemUserStatus) {
  if (status === 'active') {
    return 'bg-green-100 text-green-700 hover:bg-green-100'
  }

  if (status === 'inactive') {
    return 'bg-slate-100 text-slate-700 hover:bg-slate-100'
  }

  return 'bg-rose-100 text-rose-700 hover:bg-rose-100'
}
