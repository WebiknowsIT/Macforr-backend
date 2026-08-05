'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { Building2 } from 'lucide-react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'

import TableFilterPopover, { type TableFilterSection } from '@/components/TableFilterPopover'
import TableActionMenu from '@/components/TableActionMenu'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import DataTable, { Column } from '@/components/DataTable'
import { StatusBadge } from '@/components/StatusBadge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { listCorporates } from '@/services/admin-api/corporates'
import type { AdminCorporate } from '@/types/masters'

const corporateFilterSections: TableFilterSection[] = [
  {
    id: 'status',
    label: 'Status',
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

function coverageLabel(row: AdminCorporate) {
  if (!row.coverages?.length) return '—'
  return row.coverages.map((item) => item.name).join(', ')
}

export default function Corporates() {
  const router = useRouter()
  const [corporates, setCorporates] = useState<AdminCorporate[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string[]>([])
  const [kycStatusFilter, setKycStatusFilter] = useState<string[]>([])
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const loadCorporates = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await listCorporates({ search, page: 1, limit: 100 })
      setCorporates(response.data.items)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to fetch corporates.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [search])

  useEffect(() => {
    void loadCorporates()
  }, [loadCorporates])

  const filteredCorporates = useMemo(() => {
    return corporates.filter((corporate) => {
      const matchesStatus =
        statusFilter.length === 0 || statusFilter.includes(corporate.status)
      const matchesKycStatus =
        kycStatusFilter.length === 0 ||
        kycStatusFilter.includes(corporate.kyc_status)

      const createdDate = new Date(corporate.created_at)
      const matchesFrom = !dateFrom || createdDate >= new Date(`${dateFrom}T00:00:00`)
      const matchesTo = !dateTo || createdDate <= new Date(`${dateTo}T23:59:59`)

      return matchesStatus && matchesKycStatus && matchesFrom && matchesTo
    })
  }, [corporates, dateFrom, dateTo, kycStatusFilter, statusFilter])

  const handleDownloadClick = () => {
    const rows = filteredCorporates.map((corporate) => ({
      'Corporate Name': corporate.company_name,
      Email: corporate.email || '',
      'Registration Number': corporate.registration_number || '',
      Industry: corporate.industry_name || '',
      'Sub Category': corporate.sub_category_name || '',
      'Business Type': corporate.business_type_name || '',
      Coverage: coverageLabel(corporate),
      Status: corporate.status,
      'KYC Status': corporate.kyc_status,
      Created: new Date(corporate.created_at).toLocaleDateString('en-IN'),
    }))

    const headers = Object.keys(
      rows[0] ?? {
        'Corporate Name': '',
        Email: '',
        'Registration Number': '',
        Industry: '',
        'Sub Category': '',
        'Business Type': '',
        Coverage: '',
        Status: '',
        'KYC Status': '',
        Created: '',
      }
    )

    const csv = [
      headers.join(','),
      ...rows.map((row) =>
        headers
          .map((header) => `"${String(row[header as keyof typeof row] ?? '').replace(/"/g, '""')}"`)
          .join(',')
      ),
    ].join('\n')

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', 'corporates.csv')
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
  }

  const handleFilterChange = (sectionId: string, values: string[]) => {
    if (sectionId === 'status') {
      setStatusFilter(values)
      return
    }

    if (sectionId === 'kycStatus') {
      setKycStatusFilter(values)
    }
  }

  const clearFilters = () => {
    setStatusFilter([])
    setKycStatusFilter([])
    setDateFrom('')
    setDateTo('')
  }

  const activeFilterCount =
    statusFilter.length +
    kycStatusFilter.length +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0)

  const columns: Column<AdminCorporate>[] = [
    {
      key: 'company_name',
      header: 'Corporate Name',
      render: (row) => (
        <div>
          <p className="font-medium text-gray-900">{row.company_name}</p>
          <p className="text-sm text-gray-600">{row.email || '—'}</p>
        </div>
      ),
    },
    {
      key: 'registration_number',
      header: 'Registration Number',
      render: (row) => row.registration_number || '—',
    },
    {
      key: 'industry_name',
      header: 'Industry',
      render: (row) => row.industry_name || '—',
    },
    {
      key: 'sub_category_name',
      header: 'Sub Category',
      render: (row) => row.sub_category_name || '—',
    },
    {
      key: 'business_type_name',
      header: 'Business Type',
      render: (row) => row.business_type_name || '—',
    },
    {
      key: 'coverages',
      header: 'Coverage',
      sortable: false,
      searchable: false,
      render: (row) => (
        <span className="text-sm text-gray-700">{coverageLabel(row)}</span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'kyc_status',
      header: 'KYC Status',
      render: (row) => <StatusBadge status={row.kyc_status} />,
    },
    {
      key: 'created_at',
      header: 'Created',
      render: (row) => (
        <span className="text-sm text-gray-600">
          {new Date(row.created_at).toLocaleDateString('en-IN')}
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
              label: 'View',
              onSelect: () => router.push(`/corporates/${row.id}`),
            },
            {
              label: 'Edit',
              onSelect: () => router.push(`/corporates/${row.id}/edit`),
            },
          ]}
        />
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-50 p-2">
                <Building2 className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Total Corporates</p>
                <p className="text-2xl font-semibold text-gray-900">
                  {corporates.length}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Active</p>
            <p className="mt-1 text-2xl font-semibold text-green-600">
              {corporates.filter((c) => c.status === 'active').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">With Industry</p>
            <p className="mt-1 text-2xl font-semibold text-gray-900">
              {corporates.filter((c) => c.industry_id).length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Pending KYC</p>
            <p className="mt-1 text-2xl font-semibold text-gray-900">
              {corporates.filter((c) => c.kyc_status === 'pending').length}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Corporates</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            data={filteredCorporates}
            columns={columns}
            searchPlaceholder="Search corporates..."
            searchValue={search}
            onSearchValueChange={setSearch}
            disableClientSearch
            showDownloadButton
            onDownloadClick={handleDownloadClick}
            emptyMessage={isLoading ? 'Loading corporates...' : 'No corporates found.'}
            toolbarActions={
              <TableFilterPopover
                sections={corporateFilterSections}
                selectedValues={{ status: statusFilter, kycStatus: kycStatusFilter }}
                onSelectionChange={handleFilterChange}
                onClear={clearFilters}
                buttonLabel="Filter"
                activeFilterCount={activeFilterCount}
                extraContent={
                  <div className="space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                      Created Date
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label
                          htmlFor="corporates-date-from"
                          className="text-xs font-medium text-slate-600"
                        >
                          From
                        </Label>
                        <Input
                          id="corporates-date-from"
                          type="date"
                          value={dateFrom}
                          onChange={(event) => setDateFrom(event.target.value)}
                          className="h-11 bg-white"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label
                          htmlFor="corporates-date-to"
                          className="text-xs font-medium text-slate-600"
                        >
                          To
                        </Label>
                        <Input
                          id="corporates-date-to"
                          type="date"
                          value={dateTo}
                          onChange={(event) => setDateTo(event.target.value)}
                          className="h-11 bg-white"
                        />
                      </div>
                    </div>
                  </div>
                }
              />
            }
          />
        </CardContent>
      </Card>
    </div>
  )
}
