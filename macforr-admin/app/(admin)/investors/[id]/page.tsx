import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  BadgeIndianRupee,
  BriefcaseBusiness,
  FileCheck,
  ShieldAlert,
  Users,
} from 'lucide-react';

import { StatusBadge } from '@/components/StatusBadge';
import PaginatedStaticTable from '@/components/PaginatedStaticTable';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { auditLogs, corporates, investors, kycDocuments, transactions } from '@/lib/data';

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

function formatDateTime(value: string) {
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatInvestmentType(type: string) {
  return type.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase());
}

export default async function InvestorDetailsPage(props: PageProps<'/investors/[id]'>) {
  const { id } = await props.params;

  const investor = investors.find((item) => item.id === id);

  if (!investor) {
    notFound();
  }

  const corporate = corporates.find((item) => item.id === investor.corporateId);
  const investorKycDocuments = kycDocuments.filter((document) => document.investorId === investor.id);
  const investorTransactions = transactions.filter((transaction) => transaction.investorId === investor.id);
  const investorAuditLogs = auditLogs.filter((log) => log.targetId === investor.id);
  const completedTransactionAmount = investorTransactions
    .filter((transaction) => transaction.status === 'completed')
    .reduce((sum, transaction) => sum + transaction.amount, 0);

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-slate-950 via-slate-900 to-emerald-900 px-6 py-7 text-white shadow-xl">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-semibold tracking-tight">{investor.name}</h1>
                <StatusBadge status={investor.status} className="border-white/20 bg-white/10 text-white" />
              </div>
              <p className="max-w-3xl text-sm text-slate-300">
                Investor profile view with linked corporate information, KYC records, investment
                history, and audit trail.
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
              <BadgeIndianRupee className="mb-2 h-5 w-5 text-emerald-200" />
              <p className="text-xs uppercase tracking-[0.18em] text-slate-300">Portfolio</p>
              <p className="mt-1 text-xl font-semibold">{formatCurrency(investor.totalInvestments)}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
              <FileCheck className="mb-2 h-5 w-5 text-blue-200" />
              <p className="text-xs uppercase tracking-[0.18em] text-slate-300">KYC Status</p>
              <div className="mt-1">
                <StatusBadge status={investor.kycStatus} className="border-white/20 bg-white/10 text-white" />
              </div>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
              <ShieldAlert className="mb-2 h-5 w-5 text-amber-200" />
              <p className="text-xs uppercase tracking-[0.18em] text-slate-300">Risk Score</p>
              <p className="mt-1 text-xl font-semibold">{investor.riskScore}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-50 p-2">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Investor ID</p>
                <p className="text-sm font-semibold text-gray-900">{investor.id}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Joined On</p>
            <p className="mt-1 text-sm font-semibold text-gray-900">{formatDate(investor.createdAt)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Completed Transaction Volume</p>
            <p className="mt-1 text-sm font-semibold text-gray-900">{formatCurrency(completedTransactionAmount)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Linked Corporate</p>
            <p className="mt-1 text-sm font-semibold text-gray-900">{investor.corporateName}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
        <Card>
          <CardHeader>
            <CardTitle>Investor Information</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm font-medium text-gray-500">Full Name</p>
                <p className="mt-1 text-sm text-gray-900">{investor.name}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Email Address</p>
                <p className="mt-1 text-sm text-gray-900">{investor.email}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Phone Number</p>
                <p className="mt-1 text-sm text-gray-900">{investor.phone}</p>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Account Status</p>
                <div className="mt-1">
                  <StatusBadge status={investor.status} />
                </div>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">KYC Status</p>
                <div className="mt-1">
                  <StatusBadge status={investor.kycStatus} />
                </div>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500">Risk Score</p>
                <p className="mt-1 text-sm text-gray-900">{investor.riskScore}</p>
              </div>
            </div>
            <Separator />
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm font-medium text-gray-700">Quick summary</p>
              <p className="mt-2 text-sm leading-6 text-gray-600">
                {investor.name} is linked to {investor.corporateName}, has{' '}
                {investorKycDocuments.length} KYC submission
                {investorKycDocuments.length === 1 ? '' : 's'}, and {investorTransactions.length}{' '}
                recorded transaction{investorTransactions.length === 1 ? '' : 's'} in the system.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Corporate Association</CardTitle>
          </CardHeader>
          <CardContent>
            {corporate ? (
              <div className="space-y-4 rounded-2xl border border-slate-200 p-5">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-lg font-semibold text-slate-900">{corporate.name}</p>
                    <p className="mt-1 text-sm text-slate-600">{corporate.email}</p>
                  </div>
                  <StatusBadge status={corporate.status} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <p className="text-sm font-medium text-gray-500">Registration Number</p>
                    <p className="mt-1 text-sm text-gray-900">{corporate.registrationNumber}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">GST Number</p>
                    <p className="mt-1 text-sm text-gray-900">{corporate.gst}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Phone Number</p>
                    <p className="mt-1 text-sm text-gray-900">{corporate.phone}</p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Created On</p>
                    <p className="mt-1 text-sm text-gray-900">{formatDate(corporate.createdAt)}</p>
                  </div>
                </div>
                <Button asChild variant="outline">
                  <Link href={`/corporates/${corporate.id}`}>
                    <BriefcaseBusiness className="h-4 w-4" />
                    Open Corporate Details
                  </Link>
                </Button>
              </div>
            ) : (
              <p className="text-sm text-gray-500">No linked corporate information found.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>KYC Records</CardTitle>
          </CardHeader>
          <CardContent>
            {investorKycDocuments.length === 0 ? (
              <p className="text-sm text-gray-500">No KYC records found for this investor.</p>
            ) : (
              <PaginatedStaticTable
                headers={['KYC ID', 'PAN', 'Status', 'Submitted']}
                rows={investorKycDocuments.map((document) => ({
                  key: document.id,
                  cells: [
                    <span key={`${document.id}-id`} className="font-medium text-gray-900">
                      {document.id}
                    </span>,
                    <span key={`${document.id}-pan`} className="text-sm text-gray-700">
                      {document.panNumber}
                    </span>,
                    <StatusBadge key={`${document.id}-status`} status={document.status} />,
                    <span key={`${document.id}-submitted`} className="text-sm text-gray-600">
                      {formatDate(document.submittedAt)}
                    </span>,
                  ],
                }))}
                emptyMessage="No KYC records found for this investor."
                pageSize={5}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Audit Trail</CardTitle>
            <CardDescription>Recent admin actions related to this investor.</CardDescription>
          </CardHeader>
          <CardContent>
            {investorAuditLogs.length === 0 ? (
              <p className="text-sm text-gray-500">No audit events found for this investor.</p>
            ) : (
              <div className="space-y-3">
                {investorAuditLogs.map((log) => (
                  <div key={log.id} className="rounded-2xl border border-slate-200 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="font-medium text-slate-900">{log.action}</p>
                      <p className="text-xs text-slate-500">{formatDateTime(log.timestamp)}</p>
                    </div>
                    <p className="mt-2 text-sm text-slate-600">{log.details}</p>
                    <p className="mt-2 text-xs text-slate-500">Handled by {log.adminName}</p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
        </CardHeader>
        <CardContent>
          {investorTransactions.length === 0 ? (
            <p className="text-sm text-gray-500">No transaction history is available for this investor.</p>
          ) : (
            <PaginatedStaticTable
              headers={['Transaction', 'Unlisted Share', 'Type', 'Quantity', 'Amount', 'Status', 'Date']}
              rows={investorTransactions.map((transaction) => ({
                key: transaction.id,
                cells: [
                  <span key={`${transaction.id}-id`} className="font-medium text-gray-900">
                    {transaction.id}
                  </span>,
                  <span key={`${transaction.id}-asset`} className="text-sm text-gray-700">
                    {transaction.unlistedShareName ?? transaction.assetName}
                  </span>,
                  <span key={`${transaction.id}-type`} className="text-sm text-gray-700">
                    {formatInvestmentType(transaction.type)}
                  </span>,
                  <span key={`${transaction.id}-qty`} className="text-sm text-gray-700">
                    {transaction.quantity}
                  </span>,
                  <span key={`${transaction.id}-amount`} className="font-medium text-gray-900">
                    {formatCurrency(transaction.amount)}
                  </span>,
                  <StatusBadge key={`${transaction.id}-status`} status={transaction.status} />,
                  <span key={`${transaction.id}-date`} className="text-sm text-gray-600">
                    {formatDate(transaction.createdAt)}
                  </span>,
                ],
              }))}
              emptyMessage="No transaction history is available for this investor."
              pageSize={5}
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
