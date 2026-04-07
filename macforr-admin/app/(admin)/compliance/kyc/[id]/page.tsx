import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Building2, CheckCircle2, FileText, ShieldCheck, Users } from 'lucide-react';

import { KycReviewClient } from './review-client';
import { StatusBadge } from '@/components/StatusBadge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { kycDocuments } from '@/lib/data';

function formatDate(value: string) {
  return new Date(value).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default async function KycDetailPage(props: PageProps<'/compliance/kyc/[id]'>) {
  const { id } = await props.params;
  const document = kycDocuments.find((item) => item.id === id);

  if (!document) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-slate-950 via-slate-900 to-blue-900 px-6 py-7 text-white shadow-xl">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-semibold tracking-tight">{document.entityName}</h1>
                <StatusBadge status={document.status} className="border-white/20 bg-white/10 text-white" />
              </div>
              <p className="max-w-3xl text-sm text-slate-300">
                Detailed KYC view for the selected {document.entityType}, including documents,
                identifiers, review metadata, and compliance notes.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
              {document.entityType === 'corporate' ? (
                <Building2 className="mb-2 h-5 w-5 text-blue-200" />
              ) : (
                <Users className="mb-2 h-5 w-5 text-blue-200" />
              )}
              <p className="text-xs uppercase tracking-[0.18em] text-slate-300">Entity Type</p>
              <p className="mt-1 text-sm font-medium capitalize">{document.entityType}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
              <ShieldCheck className="mb-2 h-5 w-5 text-emerald-200" />
              <p className="text-xs uppercase tracking-[0.18em] text-slate-300">KYC ID</p>
              <p className="mt-1 text-sm font-medium">{document.id}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
              <CheckCircle2 className="mb-2 h-5 w-5 text-amber-200" />
              <p className="text-xs uppercase tracking-[0.18em] text-slate-300">Submitted</p>
              <p className="mt-1 text-sm font-medium">{formatDate(document.submittedAt)}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
        <Card>
          <CardHeader>
            <CardTitle>Entity Information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-gray-500">Name</p>
              <p className="mt-1 text-sm text-gray-900">{document.entityName}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Email</p>
              <p className="mt-1 text-sm text-gray-900">{document.entityEmail}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Type</p>
              <p className="mt-1 text-sm capitalize text-gray-900">{document.entityType}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Phone</p>
              <p className="mt-1 text-sm text-gray-900">{document.contactPhone ?? '-'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Corporate</p>
              <p className="mt-1 text-sm text-gray-900">{document.corporateName ?? '-'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Registration Number</p>
              <p className="mt-1 text-sm text-gray-900">{document.registrationNumber ?? '-'}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Review Information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-gray-500">Current Status</p>
              <div className="mt-1">
                <StatusBadge status={document.status} />
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Reviewed By</p>
              <p className="mt-1 text-sm text-gray-900">{document.reviewedBy ?? '-'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Reviewed At</p>
              <p className="mt-1 text-sm text-gray-900">
                {document.reviewedAt ? formatDate(document.reviewedAt) : '-'}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Entity ID</p>
              <p className="mt-1 text-sm text-gray-900">{document.entityId}</p>
            </div>
            {document.rejectionReason && (
              <div className="sm:col-span-2">
                <p className="text-sm font-medium text-gray-500">Rejection Reason</p>
                <p className="mt-1 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                  {document.rejectionReason}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
        <KycReviewClient document={document} />

        <Card>
          <CardHeader>
            <CardTitle>Quick Links</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {document.entityType === 'investor' && document.investorId ? (
              <Button asChild variant="outline" className="w-full justify-start">
                <Link href={`/investors/${document.investorId}`}>Open Investor Details</Link>
              </Button>
            ) : null}
            {document.corporateId ? (
              <Button asChild variant="outline" className="w-full justify-start">
                <Link href={`/corporates/${document.corporateId}`}>Open Corporate Details</Link>
              </Button>
            ) : null}
            <Button asChild variant="outline" className="w-full justify-start">
              <Link href="/compliance/kyc">Back to KYC List</Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Uploaded Documents</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium text-slate-900">
                  {document.documentLabelPrimary ?? 'Primary Document'}
                </p>
                <p className="mt-1 text-sm text-slate-600">{document.panNumber}</p>
              </div>
              <FileText className="h-5 w-5 text-slate-500" />
            </div>
            <Button asChild variant="outline" className="mt-4">
              <a href={document.panDocument} target="_blank" rel="noopener noreferrer">
                View Document
              </a>
            </Button>
          </div>
          <div className="rounded-2xl border border-slate-200 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium text-slate-900">
                  {document.documentLabelSecondary ?? 'Secondary Document'}
                </p>
                <p className="mt-1 text-sm text-slate-600">{document.aadhaarNumber}</p>
              </div>
              <FileText className="h-5 w-5 text-slate-500" />
            </div>
            <Button asChild variant="outline" className="mt-4">
              <a href={document.aadhaarDocument} target="_blank" rel="noopener noreferrer">
                View Document
              </a>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
