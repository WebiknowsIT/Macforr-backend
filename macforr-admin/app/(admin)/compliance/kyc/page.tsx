'use client';

import { useMemo, useState } from 'react';
import { CheckCircle, FileText, Users, Building2, XCircle } from 'lucide-react';

import DataTable, { Column } from '@/components/DataTable';
import { StatusBadge } from '@/components/StatusBadge';
import TableActionMenu from '@/components/TableActionMenu';
import TableFilterPopover, { type TableFilterSection } from '@/components/TableFilterPopover';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { kycDocuments } from '@/lib/data';
import type { KYCDocument } from '@/types';

const kycFilterSections: TableFilterSection[] = [
  {
    id: 'status',
    label: 'Status',
    options: [
      { label: 'Approved', value: 'approved' },
      { label: 'Pending', value: 'pending' },
      { label: 'Rejected', value: 'rejected' },
      { label: 'Under Review', value: 'under_review' },
    ],
  },
  {
    id: 'type',
    label: 'Type',
    options: [
      { label: 'All', value: 'all' },
      { label: 'Investor', value: 'investor' },
      { label: 'Corporate', value: 'corporate' },
    ],
  },
];

export default function KYCManagement() {
  const [documents] = useState(kycDocuments);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [typeFilter, setTypeFilter] = useState<string[]>([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const filteredDocuments = useMemo(() => {
    return documents.filter((document) => {
      const matchesStatus =
        statusFilter.length === 0 || statusFilter.includes(document.status);
      const matchesType =
        typeFilter.length === 0 ||
        typeFilter.includes('all') ||
        typeFilter.includes(document.entityType);

      const submittedDate = new Date(document.submittedAt);
      const matchesFrom = !dateFrom || submittedDate >= new Date(`${dateFrom}T00:00:00`);
      const matchesTo = !dateTo || submittedDate <= new Date(`${dateTo}T23:59:59`);

      return matchesStatus && matchesType && matchesFrom && matchesTo;
    });
  }, [dateFrom, dateTo, documents, statusFilter, typeFilter]);

  const handleFilterChange = (sectionId: string, values: string[]) => {
    if (sectionId === 'status') {
      setStatusFilter(values);
      return;
    }

    if (sectionId === 'type') {
      if (values.includes('all')) {
        setTypeFilter(['all']);
        return;
      }

      setTypeFilter(values.filter((value) => value !== 'all'));
    }
  };

  const clearFilters = () => {
    setStatusFilter([]);
    setTypeFilter([]);
    setDateFrom('');
    setDateTo('');
  };

  const activeFilterCount =
    statusFilter.length +
    (typeFilter.includes('all') ? 0 : typeFilter.length) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0);

  const columns: Column<KYCDocument>[] = [
    {
      key: 'entityName',
      header: 'Entity',
      render: (row) => (
        <div>
          <p className="font-medium text-gray-900">{row.entityName}</p>
          <p className="text-sm text-gray-600">{row.entityEmail}</p>
        </div>
      ),
    },
    {
      key: 'entityType',
      header: 'Type',
      render: (row) => (
        <span className="inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-medium text-blue-700">
          {row.entityType === 'corporate' ? 'Corporate' : 'Investor'}
        </span>
      ),
    },
    {
      key: 'corporateName',
      header: 'Corporate',
      render: (row) => (
        <span className="text-sm text-gray-700">{row.corporateName ?? '-'}</span>
      ),
    },
    {
      key: 'panNumber',
      header: rowHeader('Primary ID'),
      render: (row) => (
        <div className="space-y-1">
          <p className="font-medium text-gray-900">{row.panNumber}</p>
          <a
            href={row.panDocument}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs text-blue-600 hover:underline"
          >
            <FileText className="h-3 w-3" />
            {row.documentLabelPrimary ?? 'View Document'}
          </a>
        </div>
      ),
    },
    {
      key: 'aadhaarNumber',
      header: rowHeader('Secondary ID'),
      render: (row) => (
        <div className="space-y-1">
          <p className="font-medium text-gray-900">{row.aadhaarNumber}</p>
          <a
            href={row.aadhaarDocument}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1 text-xs text-blue-600 hover:underline"
          >
            <FileText className="h-3 w-3" />
            {row.documentLabelSecondary ?? 'View Document'}
          </a>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'submittedAt',
      header: 'Submitted',
      render: (row) => (
        <span className="text-sm text-gray-600">
          {new Date(row.submittedAt).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })}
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
              href: `/compliance/kyc/${row.id}`,
            },
          ]}
        />
      ),
    },
  ];

  const stats = {
    total: documents.length,
    investors: documents.filter((doc) => doc.entityType === 'investor').length,
    corporates: documents.filter((doc) => doc.entityType === 'corporate').length,
    approved: documents.filter((doc) => doc.status === 'approved').length,
    rejected: documents.filter((doc) => doc.status === 'rejected').length,
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Total KYC</p>
            <p className="mt-1 text-2xl font-semibold text-gray-900">{stats.total}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-blue-600" />
              <div>
                <p className="text-sm text-gray-600">Investor KYC</p>
                <p className="mt-1 text-2xl font-semibold text-gray-900">{stats.investors}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Building2 className="h-5 w-5 text-indigo-600" />
              <div>
                <p className="text-sm text-gray-600">Corporate KYC</p>
                <p className="mt-1 text-2xl font-semibold text-gray-900">{stats.corporates}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <CheckCircle className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm text-gray-600">Approved</p>
                <p className="mt-1 text-2xl font-semibold text-green-600">{stats.approved}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <XCircle className="h-5 w-5 text-red-600" />
              <div>
                <p className="text-sm text-gray-600">Rejected</p>
                <p className="mt-1 text-2xl font-semibold text-red-600">{stats.rejected}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>KYC Documents</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            data={filteredDocuments}
            columns={columns}
            searchPlaceholder="Search by entity, email, corporate, or ID..."
            emptyMessage="No KYC documents found"
            toolbarActions={
              <TableFilterPopover
                sections={kycFilterSections}
                selectedValues={{ status: statusFilter, type: typeFilter }}
                onSelectionChange={handleFilterChange}
                onClear={clearFilters}
                buttonLabel="Filter"
                activeFilterCount={activeFilterCount}
                extraContent={
                  <div className="space-y-3">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                      Date Range
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-2">
                        <Label htmlFor="kyc-date-from" className="text-xs font-medium text-slate-600">
                          From
                        </Label>
                        <Input
                          id="kyc-date-from"
                          type="date"
                          value={dateFrom}
                          onChange={(event) => setDateFrom(event.target.value)}
                          className="h-11 bg-white"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="kyc-date-to" className="text-xs font-medium text-slate-600">
                          To
                        </Label>
                        <Input
                          id="kyc-date-to"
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

function rowHeader(label: string) {
  return label;
}
