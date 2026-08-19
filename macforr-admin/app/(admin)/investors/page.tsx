'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Users } from 'lucide-react'
import toast from 'react-hot-toast'

import TableFilterPopover, { type TableFilterSection } from '@/components/TableFilterPopover'
import TableActionMenu from '@/components/TableActionMenu'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import DataTable, { Column } from '@/components/DataTable'
import { StatusBadge } from '@/components/StatusBadge'
import { listInvestors, type AdminInvestor } from '@/services/admin-api/investors'
import { resolveUploadUrl } from '@/lib/resolve-upload-url'

const investorFilterSections: TableFilterSection[] = [
  {
    id: 'status',
    label: 'Account Status',
    options: [
      { label: 'Active', value: 'active' },
      { label: 'Inactive', value: 'inactive' },
      { label: 'Blocked', value: 'blocked' },
      { label: 'Pending', value: 'pending' },
    ],
  },
  {
    id: 'kycStatus',
    label: 'KYC Status',
    options: [
      { label: 'Approved', value: 'approved' },
      { label: 'Pending', value: 'pending' },
      { label: 'Rejected', value: 'rejected' },
    ],
  },
]

function displayName(row: AdminInvestor) {
  return (
    row.name ||
    [row.first_name, row.middle_name, row.last_name].filter(Boolean).join(' ') ||
    `Investor #${row.id}`
  )
}

export default function Investors() {
  const router = useRouter()
  const [investors, setInvestors] = useState<AdminInvestor[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string[]>([])
  const [kycStatusFilter, setKycStatusFilter] = useState<string[]>([])
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0 })

  const loadInvestors = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await listInvestors({ search, page: 1, limit: 100 })
      setInvestors(response.data.items)
      setPagination(response.data.pagination)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to fetch investors.')
    } finally {
      setIsLoading(false)
    }
  }, [search])

  useEffect(() => {
    void loadInvestors()
  }, [loadInvestors])

  const filteredInvestors = useMemo(() => {
    return investors.filter((investor) => {
      const status = investor.status || ''
      const kyc = investor.kyc_status || ''
      const matchesStatus = statusFilter.length === 0 || statusFilter.includes(status)
      const matchesKyc =
        kycStatusFilter.length === 0 || kycStatusFilter.includes(kyc)
      return matchesStatus && matchesKyc
    })
  }, [investors, kycStatusFilter, statusFilter])

  const handleFilterChange = (sectionId: string, values: string[]) => {
    if (sectionId === 'status') setStatusFilter(values)
    if (sectionId === 'kycStatus') setKycStatusFilter(values)
  }

  const clearFilters = () => {
    setStatusFilter([])
    setKycStatusFilter([])
  }

  const columns: Column<AdminInvestor>[] = [
    {
      key: 'name',
      header: 'Investor',
      render: (row) => (
        <div className="flex items-center gap-3">
          {row.logo_url ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={resolveUploadUrl(row.logo_url)}
              alt=""
              className="h-9 w-9 rounded-lg border border-slate-200 object-cover bg-slate-50"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-xs font-medium text-slate-500">
              {displayName(row).slice(0, 1).toUpperCase()}
            </div>
          )}
          <div>
            <p className="font-medium text-slate-900">{displayName(row)}</p>
            <p className="text-xs text-slate-500">{row.email || '—'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'phone',
      header: 'Phone',
      render: (row) => <span className="text-sm text-slate-600">{row.phone || '—'}</span>,
    },
    {
      key: 'kyc_status',
      header: 'KYC',
      render: (row) => <StatusBadge status={row.kyc_status || 'pending'} />,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status || 'pending'} />,
    },
    {
      key: 'actions',
      header: '',
      render: (row) => (
        <TableActionMenu
          actions={[
            {
              label: 'View',
              onSelect: () => router.push(`/investors/${row.id}`),
            },
            {
              label: 'Edit logo',
              onSelect: () => router.push(`/investors/${row.id}/edit`),
            },
          ]}
        />
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Total investors</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-50 p-2">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <p className="text-2xl font-semibold text-gray-900">{pagination.total}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">KYC approved</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-gray-900">
              {investors.filter((i) => i.kyc_status === 'approved').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-slate-500">Active</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-gray-900">
              {investors.filter((i) => i.status === 'active').length}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="pt-6">
          <DataTable
            columns={columns}
            data={filteredInvestors}
            searchPlaceholder="Search investors..."
            searchValue={search}
            onSearchValueChange={setSearch}
            disableClientSearch
            emptyMessage={isLoading ? 'Loading investors...' : 'No investors found.'}
            toolbarActions={
              <TableFilterPopover
                sections={investorFilterSections}
                selectedValues={{
                  status: statusFilter,
                  kycStatus: kycStatusFilter,
                }}
                onSelectionChange={handleFilterChange}
                onClear={clearFilters}
              />
            }
          />
        </CardContent>
      </Card>
    </div>
  )
}
