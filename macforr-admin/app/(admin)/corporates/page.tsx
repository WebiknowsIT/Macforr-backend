'use client';

import { useMemo, useState } from 'react';
import { Building2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import TableFilterPopover, { type TableFilterSection } from '@/components/TableFilterPopover';
import TableActionMenu from '@/components/TableActionMenu';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import DataTable, { Column } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { corporates, kycDocuments, investors } from '@/lib/data';
import type { Corporate } from '@/types';

const corporateFilterSections: TableFilterSection[] = [
  {
    id: 'status',
    label: 'Status',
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
      { label: 'No KYC', value: 'No KYC' },
    ],
  },
]

export default function Corporates() {
  const router = useRouter();
  const [statusFilter, setStatusFilter] = useState<string[]>([])
  const [kycStatusFilter, setKycStatusFilter] = useState<string[]>([])
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')

  const getCorporateKycStatus = (corporateId: string) => {
    const corporateInvestorIds = investors
      .filter((investor) => investor.corporateId === corporateId)
      .map((investor) => investor.id);

    const corporateKycStatuses = kycDocuments
      .filter(
        (document) =>
          document.investorId != null && corporateInvestorIds.includes(document.investorId)
      )
      .map((document) => document.status);

    if (corporateKycStatuses.includes('under_review')) {
      return 'under_review';
    }

    if (corporateKycStatuses.includes('pending')) {
      return 'pending';
    }

    if (corporateKycStatuses.includes('rejected')) {
      return 'rejected';
    }

    if (corporateKycStatuses.includes('approved')) {
      return 'approved';
    }

    return 'No KYC';
  };

  const handleDownloadClick = () => {
    const rows = filteredCorporates.map((corporate) => ({
      'Corporate Name': corporate.name,
      Email: corporate.email,
      'Registration Number': corporate.registrationNumber,
      GST: corporate.gst,
      Investors: corporate.totalInvestors,
      'Total Investments': corporate.totalInvestments,
      Status: corporate.status,
      'KYC Status': getCorporateKycStatus(corporate.id),
      Created: new Date(corporate.createdAt).toLocaleDateString('en-IN'),
    }))

    const headers = Object.keys(rows[0] ?? {
      'Corporate Name': '',
      Email: '',
      'Registration Number': '',
      GST: '',
      Investors: '',
      'Total Investments': '',
      Status: '',
      'KYC Status': '',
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
    link.setAttribute('download', 'corporates.csv')
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    window.URL.revokeObjectURL(url)
  };

  const filteredCorporates = useMemo(() => {
    return corporates.filter((corporate) => {
      const kycStatus = getCorporateKycStatus(corporate.id)

      const matchesStatus =
        statusFilter.length === 0 || statusFilter.includes(corporate.status)
      const matchesKycStatus =
        kycStatusFilter.length === 0 || kycStatusFilter.includes(kycStatus)

      const createdDate = new Date(corporate.createdAt)
      const matchesFrom = !dateFrom || createdDate >= new Date(`${dateFrom}T00:00:00`)
      const matchesTo = !dateTo || createdDate <= new Date(`${dateTo}T23:59:59`)

      return matchesStatus && matchesKycStatus && matchesFrom && matchesTo
    })
  }, [dateFrom, dateTo, kycStatusFilter, statusFilter])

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

  const columns: Column<Corporate>[] = [
    {
      key: 'name',
      header: 'Corporate Name',
      render: (row: Corporate) => (
        <div>
          <p className="font-medium text-gray-900">{row.name}</p>
          <p className="text-sm text-gray-600">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'registrationNumber',
      header: 'Registration Number',
    },
    {
      key: 'gst',
      header: 'GST',
    },
    {
      key: 'totalInvestors',
      header: 'Investors',
      render: (row: Corporate) => (
        <span className="font-medium text-gray-900">{row.totalInvestors}</span>
      ),
    },
    {
      key: 'totalInvestments',
      header: 'Total Investments',
      render: (row: Corporate) => (
        <span className="font-medium text-gray-900">
          ₹{(row.totalInvestments / 10000000).toFixed(1)}Cr
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row: Corporate) => <StatusBadge status={row.status} />,
    },
    {
      key: 'kycStatus',
      header: 'KYC Status',
      sortable: false,
      searchable: false,
      render: (row: Corporate) => <StatusBadge status={getCorporateKycStatus(row.id)} />,
    },
    {
      key: 'createdAt',
      header: 'Created',
      render: (row: Corporate) => (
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
      render: (row: Corporate) => (
        <TableActionMenu
          items={[
            {
              label: 'View',
              onSelect: () => router.push(`/corporates/${row.id}`),
            },
          ]}
        />
      ),
    },
  ];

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
                <p className="text-2xl font-semibold text-gray-900">{corporates.length}</p>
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
            <p className="text-sm text-gray-600">Total Investors</p>
            <p className="mt-1 text-2xl font-semibold text-gray-900">
              {corporates.reduce((sum, c) => sum + c.totalInvestors, 0)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Total AUM</p>
            <p className="mt-1 text-2xl font-semibold text-gray-900">
              ₹{(corporates.reduce((sum, c) => sum + c.totalInvestments, 0) / 10000000).toFixed(1)}Cr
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
            showDownloadButton
            onDownloadClick={handleDownloadClick}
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
                        <Label htmlFor="corporates-date-from" className="text-xs font-medium text-slate-600">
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
                        <Label htmlFor="corporates-date-to" className="text-xs font-medium text-slate-600">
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
  );
}
