'use client'

import DataTable, { Column } from '@/components/DataTable';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import TableFilterPopover, { type TableFilterSection } from '@/components/TableFilterPopover';
import TableActionMenu from '@/components/TableActionMenu';
import { CheckCircle, Building2, XCircle } from "lucide-react";
import { useState } from "react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { companiesData, type CompanyApplication } from "@/lib/approve-companies-data";

const companyFilterSections: TableFilterSection[] = [
  {
    id: 'status',
    label: 'Status',
    options: [
      { label: 'Pending', value: 'pending' },
      { label: 'Approved', value: 'approved' },
      { label: 'Rejected', value: 'rejected' },
    ],
  },
];

function filterCompanies(
  companies: CompanyApplication[],
  statusFilter: string[]
) {
  return companies.filter((company) => {
    const matchesStatus = statusFilter.length === 0 || statusFilter.includes(company.status);

    return matchesStatus;
  });
}

export default function ApproveCompanies() {
  const [companies, setCompanies] = useState(companiesData);
  const [statusFilter, setStatusFilter] = useState<string[]>([]);
  const [approveDialogOpen, setApproveDialogOpen] = useState(false);
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [companyToAction, setCompanyToAction] = useState<number | null>(null);

  const handleApprove = (id: number) => {
    setCompanyToAction(id);
    setApproveDialogOpen(true);
  };

  const confirmApprove = () => {
    if (companyToAction) {
      setCompanies((currentCompanies) =>
        currentCompanies.map((company) =>
          company.id === companyToAction ? { ...company, status: "approved" } : company
        ),
      );
      setApproveDialogOpen(false);
      setCompanyToAction(null);
    }
  };

  const handleReject = (id: number) => {
    setCompanyToAction(id);
    setRejectDialogOpen(true);
  };

  const confirmReject = () => {
    if (companyToAction) {
      setCompanies((currentCompanies) =>
        currentCompanies.map((company) =>
          company.id === companyToAction ? { ...company, status: "rejected" } : company
        ),
      );
      setRejectDialogOpen(false);
      setCompanyToAction(null);
    }
  };

  const pendingCount = companies.filter(c => c.status === "pending").length;
  const approvedCount = companies.filter(c => c.status === "approved").length;
  const rejectedCount = companies.filter(c => c.status === "rejected").length;
  const filteredCompanies = filterCompanies(companies, statusFilter);

  const handleFilterChange = (sectionId: string, values: string[]) => {
    if (sectionId === 'status') {
      setStatusFilter(values);
    }
  };

  const clearFilters = () => {
    setStatusFilter([]);
  };

  const columns: Column<CompanyApplication>[] = [
    {
      key: 'name',
      header: 'Company Name',
      render: (row) => (
        <div>
          <p className="font-medium text-gray-900">{row.name}</p>
          <p className="text-sm text-gray-500">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'registrationNo',
      header: 'Registration No',
      render: (row) => <span className="font-mono text-sm">{row.registrationNo}</span>,
    },
    {
      key: 'industry',
      header: 'Industry',
    },
    {
      key: 'submittedDate',
      header: 'Submitted Date',
    },
    {
      key: 'documents',
      header: 'Documents',
      render: (row) => <span>{row.documents} files</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge
          variant={
            row.status === "approved"
              ? "default"
              : row.status === "rejected"
                ? "destructive"
                : "secondary"
          }
          className={
            row.status === "approved"
              ? "bg-green-100 text-green-700 hover:bg-green-100"
              : row.status === "pending"
                ? "bg-orange-100 text-orange-700 hover:bg-orange-100"
                : ""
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
              label: 'View',
              href: `/compliance/approve-companies/${row.id}`,
            },
            ...(row.status === 'pending'
              ? [
                  {
                    label: 'Approve',
                    onSelect: () => handleApprove(row.id),
                  },
                  {
                    label: 'Reject',
                    onSelect: () => handleReject(row.id),
                    destructive: true,
                    separatorBefore: true,
                  },
                ]
              : []),
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Pending Review</p>
                <p className="text-2xl font-bold text-orange-600 mt-1">{pendingCount}</p>
              </div>
              <Building2 className="w-8 h-8 text-orange-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Approved</p>
                <p className="text-2xl font-bold text-green-600 mt-1">{approvedCount}</p>
              </div>
              <CheckCircle className="w-8 h-8 text-green-600" />
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Rejected</p>
                <p className="text-2xl font-bold text-red-600 mt-1">{rejectedCount}</p>
              </div>
              <XCircle className="w-8 h-8 text-red-600" />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Companies Table */}
      <Card>
        <CardHeader>
          <CardTitle>Company Applications</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            data={filteredCompanies}
            columns={columns}
            itemsPerPage={5}
            searchPlaceholder="Search companies..."
            emptyMessage="No company applications match your search or filter."
            customSearch={(row, query) => {
              const normalizedQuery = query.toLowerCase();
              return (
                row.name.toLowerCase().includes(normalizedQuery) ||
                row.registrationNo.toLowerCase().includes(normalizedQuery) ||
                row.email.toLowerCase().includes(normalizedQuery) ||
                row.industry.toLowerCase().includes(normalizedQuery)
              );
            }}
            toolbarActions={
              <TableFilterPopover
                sections={companyFilterSections}
                selectedValues={{ status: statusFilter }}
                onSelectionChange={handleFilterChange}
                onClear={clearFilters}
                buttonLabel="Filter"
              />
            }
          />
        </CardContent>
      </Card>

      {/* Approve Confirmation Dialog */}
      <AlertDialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Approve Company</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to approve this company? This will grant them access to all platform services.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmApprove} className="bg-green-600 hover:bg-green-700">
              Approve
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Reject Confirmation Dialog */}
      <AlertDialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Reject Company</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to reject this company application? This action can be reversed later.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmReject} className="bg-red-600 hover:bg-red-700">
              Reject
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
