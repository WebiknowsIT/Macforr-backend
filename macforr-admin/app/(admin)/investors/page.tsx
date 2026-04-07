'use client';

import { useMemo, useState } from 'react';
import { Users } from 'lucide-react';
import TableFilterPopover, { type TableFilterSection } from '@/components/TableFilterPopover';
import TableActionMenu from '@/components/TableActionMenu';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import DataTable, { Column } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { investors } from '@/lib/data';
import type { Investor } from '@/types';

const investorFilterSections: TableFilterSection[] = [
  {
    id: 'status',
    label: 'Account Status',
    options: [
      { label: 'Active', value: 'active' },
      { label: 'Inactive', value: 'inactive' },
      { label: 'Blocked', value: 'blocked' },
      { label: 'Suspended', value: 'suspended' },
    ],
  },
  {
    id: 'kycStatus',
    label: 'KYC Status',
    options: [
      { label: 'Approved', value: 'approved' },
      { label: 'Pending', value: 'pending' },
      { label: 'Rejected', value: 'rejected' },
      { label: 'Under Review', value: 'under_review' },
    ],
  },
  {
    id: 'corporate',
    label: 'Corporate',
    options: Array.from(new Set(investors.map((investor) => investor.corporateName))).map((name) => ({
      label: name,
      value: name,
    })),
  },
]

export default function Investors() {
  const [statusFilter, setStatusFilter] = useState<string[]>([])
  const [kycStatusFilter, setKycStatusFilter] = useState<string[]>([])
  const [corporateFilter, setCorporateFilter] = useState<string[]>([])
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const filteredInvestors = useMemo(() => {
    return investors.filter((investor) => {
      const matchesStatus =
        statusFilter.length === 0 || statusFilter.includes(investor.status)
      const matchesKycStatus =
        kycStatusFilter.length === 0 || kycStatusFilter.includes(investor.kycStatus)
      const matchesCorporate =
        corporateFilter.length === 0 || corporateFilter.includes(investor.corporateName)

      const createdDate = new Date(investor.createdAt)
      const matchesFrom = !dateFrom || createdDate >= new Date(`${dateFrom}T00:00:00`)
      const matchesTo = !dateTo || createdDate <= new Date(`${dateTo}T23:59:59`)

      return matchesStatus && matchesKycStatus && matchesCorporate && matchesFrom && matchesTo
    })
  }, [corporateFilter, dateFrom, dateTo, kycStatusFilter, statusFilter])

  const handleFilterChange = (sectionId: string, values: string[]) => {
    if (sectionId === 'status') {
      setStatusFilter(values)
      return
    }

    if (sectionId === 'kycStatus') {
      setKycStatusFilter(values)
      return
    }

    if (sectionId === 'corporate') {
      setCorporateFilter(values)
    }
  }

  const clearFilters = () => {
    setStatusFilter([])
    setKycStatusFilter([])
    setCorporateFilter([])
    setDateFrom('')
    setDateTo('')
  }

  const activeFilterCount =
    statusFilter.length +
    kycStatusFilter.length +
    corporateFilter.length +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0)

  const handleDownloadClick = () => {
    const rows = filteredInvestors.map((investor) => ({
      'Investor Name': investor.name,
      Email: investor.email,
      Phone: investor.phone,
      Corporate: investor.corporateName,
      'KYC Status': investor.kycStatus,
      'Account Status': investor.status,
      'Total Investments': investor.totalInvestments,
      Created: new Date(investor.createdAt).toLocaleDateString('en-IN'),
    }))

    const headers = Object.keys(rows[0] ?? {
      'Investor Name': '',
      Email: '',
      Phone: '',
      Corporate: '',
      'KYC Status': '',
      'Account Status': '',
      'Total Investments': '',
      Created: '',
    })

    const csv = [
      headers.join(','),
      ...rows.map((row) =>
        headers
          .map((header) => `"${String(row[header as keyof typeof row] ?? '').replace(/"/g, '""')}"`)
          .join(','),
      ),
    ].join('\n')

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = window.URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', 'investors.csv')
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
  }

  const columns: Column<Investor>[] = [
    {
      key: 'name',
      header: 'Investor Name',
      render: (row: Investor) => (
        <div>
          <p className="font-medium text-gray-900">{row.name}</p>
          <p className="text-sm text-gray-600">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'corporateName',
      header: 'Corporate',
    },
    {
      key: 'kycStatus',
      header: 'KYC Status',
      render: (row) => <StatusBadge status={row.kycStatus} />,
    },
    {
      key: 'status',
      header: 'Account Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'totalInvestments',
      header: 'Total Investments',
      render: (row) => (
        <span className="font-medium text-gray-900">
          ₹{row.totalInvestments.toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'createdAt',
      header: 'Created',
      render: (row) => (
        <span className="text-sm text-gray-600">
          {new Date(row.createdAt).toLocaleDateString('en-IN')}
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
              href: `/investors/${row.id}`,
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">

      <div className="grid gap-4 md:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-50 p-2">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Total Investors</p>
                <p className="text-2xl font-semibold text-gray-900">{investors.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">KYC Approved</p>
            <p className="mt-1 text-2xl font-semibold text-green-600">
              {investors.filter((i) => i.kycStatus === 'approved').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">KYC Pending</p>
            <p className="mt-1 text-2xl font-semibold text-yellow-600">
              {investors.filter((i) => i.kycStatus === 'pending').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Active</p>
            <p className="mt-1 text-2xl font-semibold text-green-600">
              {investors.filter((i) => i.status === 'active').length}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Blocked</p>
            <p className="mt-1 text-2xl font-semibold text-red-600">
              {investors.filter((i) => i.status === 'blocked').length}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Investors</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            data={filteredInvestors}
            columns={columns}
            searchPlaceholder="Search investors..."
            showDownloadButton
            onDownloadClick={handleDownloadClick}
            toolbarActions={
              <TableFilterPopover
                sections={investorFilterSections}
                selectedValues={{
                  status: statusFilter,
                  kycStatus: kycStatusFilter,
                  corporate: corporateFilter,
                }}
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
                        <Label htmlFor="investors-date-from" className="text-xs font-medium text-slate-600">
                          From
                        </Label>
                        <Input
                          id="investors-date-from"
                          type="date"
                          value={dateFrom}
                          onChange={(event) => setDateFrom(event.target.value)}
                          className="h-11 bg-white"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="investors-date-to" className="text-xs font-medium text-slate-600">
                          To
                        </Label>
                        <Input
                          id="investors-date-to"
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
  );
}
