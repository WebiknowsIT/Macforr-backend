import { notFound } from 'next/navigation';
import {
  BadgeIndianRupee,
  Building2,
  Users,
} from 'lucide-react';

import { StatusBadge } from '@/components/StatusBadge';
import PaginatedStaticTable from '@/components/PaginatedStaticTable';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { corporates, investors, kycDocuments, transactions, unlistedShares } from '@/lib/data';

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export default async function CorporateDetailsPage(props: PageProps<'/corporates/[id]'>) {
  const { id } = await props.params;

  const corporate = corporates.find((item) => item.id === id);

  if (!corporate) {
    notFound();
  }

  const corporateInvestors = investors.filter((investor) => investor.corporateId === corporate.id);
  const corporateInvestorIds = new Set(corporateInvestors.map((investor) => investor.id));
  const corporateKycDocuments = kycDocuments.filter((document) => {
    return document.investorId != null && corporateInvestorIds.has(document.investorId);
  });
  const corporateShares = unlistedShares.filter((share) => share.corporateId === corporate.id);
  const corporateTransactions = transactions.filter((transaction) =>
    corporateInvestorIds.has(transaction.investorId),
  );
  const completedTransactions = corporateTransactions.filter(
    (transaction) => transaction.status === 'completed',
  );
  const deployedAmount = completedTransactions.reduce(
    (sum, transaction) => sum + transaction.amount,
    0,
  );

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-slate-950 via-slate-900 to-sky-900 px-6 py-7 text-white shadow-xl">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-semibold tracking-tight">{corporate.name}</h1>
                <StatusBadge status={corporate.status} className="border-white/20 bg-white/10 text-white" />
              </div>
              <p className="max-w-3xl text-sm text-slate-300">
                Detailed view of the corporate account, related investors, compliance records,
                internal share inventory, and recent investment activity.
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
              <Users className="mb-2 h-5 w-5 text-blue-200" />
              <p className="text-xs uppercase tracking-[0.18em] text-slate-300">Investors</p>
              <p className="mt-1 text-xl font-semibold">{corporateInvestors.length}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
              <BadgeIndianRupee className="mb-2 h-5 w-5 text-emerald-200" />
              <p className="text-xs uppercase tracking-[0.18em] text-slate-300">AUM</p>
              <p className="mt-1 text-xl font-semibold">{formatCurrency(corporate.totalInvestments)}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-50 p-2">
                <Building2 className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Registration</p>
                <p className="text-sm font-semibold text-gray-900">{corporate.registrationNumber}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">GST Number</p>
            <p className="mt-1 text-sm font-semibold text-gray-900">{corporate.gst}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Created On</p>
            <p className="mt-1 text-sm font-semibold text-gray-900">{formatDate(corporate.createdAt)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Completed Transaction Volume</p>
            <p className="mt-1 text-sm font-semibold text-gray-900">{formatCurrency(deployedAmount)}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.0fr_1.0fr]">
        <Card>
          <CardHeader>
            <CardTitle className=''>Corporate Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm font-medium text-gray-500">Company Name</p>
                <p className="mt-1 text-sm text-gray-900">{corporate.name}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Corporate ID</p>
                <p className="mt-1 text-sm text-gray-900">{corporate.id}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Email Address</p>
                <p className="mt-1 text-sm text-gray-900">{corporate.email}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Phone Number</p>
                <p className="mt-1 text-sm text-gray-900">{corporate.phone}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Status</p>
                <div className="mt-1">
                  <StatusBadge status={corporate.status} />
                </div>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Total Investments</p>
                <p className="mt-1 text-sm text-gray-900">{formatCurrency(corporate.totalInvestments)}</p>
              </div>
            </div>
            <Separator />
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm font-medium text-gray-700">Quick summary</p>
              <p className="mt-2 text-sm leading-6 text-gray-600">
                {corporate.name} currently has {corporateInvestors.length} linked investors,{' '}
                {corporateKycDocuments.filter((document) => document.status === 'approved').length}{' '}
                approved KYC submissions, and {corporateShares.length} internal share
                {corporateShares.length === 1 ? '' : 's'} tracked in the panel.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Investor Snapshot</CardTitle>
          </CardHeader>
          <CardContent>
            {corporateInvestors.length === 0 ? (
              <p className="text-sm text-gray-500">No investors are linked to this corporate yet.</p>
            ) : (
              <PaginatedStaticTable
                headers={['Investor', 'KYC', 'Status', 'Total Investments', 'Joined']}
                rows={corporateInvestors.map((investor) => ({
                  key: investor.id,
                  cells: [
                    <div key={`${investor.id}-investor`}>
                      <p className="font-medium text-gray-900">{investor.name}</p>
                      <p className="text-sm text-gray-500">{investor.email}</p>
                    </div>,
                    <StatusBadge key={`${investor.id}-kyc`} status={investor.kycStatus} />,
                    <StatusBadge key={`${investor.id}-status`} status={investor.status} />,
                    <span key={`${investor.id}-amount`} className="font-medium text-gray-900">
                      {formatCurrency(investor.totalInvestments)}
                    </span>,
                    <span key={`${investor.id}-joined`} className="text-sm text-gray-600">
                      {formatDate(investor.createdAt)}
                    </span>,
                  ],
                }))}
                emptyMessage="No investors are linked to this corporate yet."
                pageSize={5}
              />
            )}
          </CardContent>
        </Card>
      </div>
{/* 
      <Card>
        <CardHeader>
          <CardTitle>Recent Transactions</CardTitle>
        </CardHeader>
        <CardContent>
          {corporateTransactions.length === 0 ? (
            <p className="text-sm text-gray-500">No transaction history is available for this corporate.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Transaction</TableHead>
                  <TableHead>Investor</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Date</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {corporateTransactions.map((transaction) => (
                  <TableRow key={transaction.id}>
                    <TableCell>
                      <div>
                        <p className="font-medium text-gray-900">{transaction.unlistedShareName}</p>
                        <p className="text-sm text-gray-500">{transaction.id}</p>
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-gray-700">{transaction.investorName}</TableCell>
                    <TableCell className="text-sm text-gray-700">
                      {formatInvestmentType(transaction.type)}
                    </TableCell>
                    <TableCell className="font-medium text-gray-900">
                      {formatCurrency(transaction.amount)}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={transaction.status} />
                    </TableCell>
                    <TableCell className="text-sm text-gray-600">
                      {formatDate(transaction.createdAt)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card> */}
    </div>
  );
}
