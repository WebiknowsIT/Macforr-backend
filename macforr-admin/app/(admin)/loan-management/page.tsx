'use client'

import { Banknote, CheckCircle, Clock } from 'lucide-react'
import { useRouter } from 'next/navigation';
import DataTable, { Column } from '@/components/DataTable'
import { StatusBadge } from '@/components/StatusBadge'
import TableActionMenu from '@/components/TableActionMenu'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { loanProducts, type LoanProduct } from '@/lib/loan-data'

export default function LoanManagement() {
  const router = useRouter();

  const stats = {
    total: loanProducts.length,
    active: loanProducts.filter((loan) => loan.status === 'active').length,
    draft: loanProducts.filter((loan) => loan.status === 'draft').length,
    applications: loanProducts.reduce((sum, loan) => sum + loan.applications, 0),
  }

  const columns: Column<LoanProduct>[] = [
    {
      key: 'title',
      header: 'Loan Product',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.title}</p>
          <p className="text-sm text-slate-500">{row.category} • {row.industry.join(', ')}</p>
        </div>
      ),
    },
    {
      key: 'amountRange',
      header: 'Amount Range',
    },
    {
      key: 'interestRate',
      header: 'Interest Rate',
    },
    {
      key: 'tenure',
      header: 'Tenure',
    },
    {
      key: 'applications',
      header: 'Applications',
      render: (row) => <span className="font-medium text-slate-900">{row.applications}</span>,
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
              label: 'View',
              href: `/loan-management/${row.id}`,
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
              <Banknote className="h-5 w-5 text-blue-600" />
              <div>
                <p className="text-sm text-gray-600">Loan Products</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <CheckCircle className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm text-gray-600">Active Loans</p>
                <p className="text-2xl font-semibold text-green-600">{stats.active}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Clock className="h-5 w-5 text-orange-600" />
              <div>
                <p className="text-sm text-gray-600">Draft Loans</p>
                <p className="text-2xl font-semibold text-orange-600">{stats.draft}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Applications Received</p>
            <p className="mt-1 text-2xl font-semibold text-gray-900">{stats.applications}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Loan Products Added by Admin</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            data={loanProducts}
            columns={columns}
            showAddLoanButton
            searchPlaceholder="Search loan products..."
            onAddLoanClick={() => router.push('/loan-management/add')}
          />
        </CardContent>
      </Card>
    </div>
  )
}
