'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import toast from 'react-hot-toast'

import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PageLoader } from '@/components/ui/page-loader'
import { getLoan, listLoanApplications } from '@/services/admin-api/loans'
import type { AdminLoan, AdminLoanApplication } from '@/types/loans'
import { LoanApplicationsClient } from './review-client'
import { resolveUploadUrl } from '@/lib/resolve-upload-url'

function formatMoney(value?: number | null) {
  if (value == null) return '—'
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)
}

function formatDate(value?: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export default function LoanDetailPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const [loan, setLoan] = useState<AdminLoan | null>(null)
  const [applications, setApplications] = useState<AdminLoanApplication[]>([])
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    async function load() {
      setIsLoading(true)
      try {
        const [loanResponse, appsResponse] = await Promise.all([
          getLoan(params.id),
          listLoanApplications({ loanId: params.id, limit: 50 }),
        ])
        setLoan(loanResponse.data)
        setApplications(appsResponse.data.items)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Unable to load loan.')
        router.push('/loan-management')
      } finally {
        setIsLoading(false)
      }
    }

    if (params.id) {
      void load()
    }
  }, [params.id, router])

  if (isLoading || !loan) {
    return <PageLoader label="Loading loan product..." />
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-slate-950 via-slate-900 to-blue-900 px-6 py-7 text-white shadow-xl">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex flex-wrap items-start gap-4">
            {loan.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={resolveUploadUrl(loan.logoUrl)}
                alt=""
                className="h-16 w-16 rounded-2xl border border-white/20 bg-white object-contain p-1"
              />
            ) : null}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-semibold tracking-tight">{loan.title}</h1>
                <StatusBadge
                  status={loan.status}
                  className="border-white/20 bg-white/10 text-white"
                />
              </div>
              <p className="max-w-3xl text-sm text-slate-300">
                {loan.companyName || 'Loan product'} • {loan.category || 'Uncategorized'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              className="border-white/30 bg-white/10 text-white hover:bg-white/20"
              asChild
            >
              <Link href={`/loan-management/${loan.id}/edit`}>Edit loan</Link>
            </Button>
            <Button
              variant="outline"
              className="border-white/30 bg-white/10 text-white hover:bg-white/20"
              asChild
            >
              <Link href={`/loan-management/applications?loanId=${loan.id}`}>
                View all applications
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Applications</p>
            <p className="mt-1 text-2xl font-semibold text-slate-900">{loan.applications}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Approved</p>
            <p className="mt-1 text-2xl font-semibold text-green-600">{loan.approvedCount}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Max Funding</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">
              {loan.fundingText || formatMoney(loan.maxFunding)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Interest Rate</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">
              {loan.interestRate != null ? `${loan.interestRate}%` : '—'}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="border border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle>Loan Information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-slate-500">Category</p>
              <p className="mt-1 text-sm text-slate-900">{loan.category || '—'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Loan Type</p>
              <p className="mt-1 text-sm text-slate-900">{loan.loanType || '—'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Industries</p>
              <p className="mt-1 text-sm text-slate-900">
                {loan.industries?.length ? loan.industries.join(', ') : '—'}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Tenure</p>
              <p className="mt-1 text-sm text-slate-900">
                {loan.tenureMonths != null ? `${loan.tenureMonths} months` : '—'}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Minimum CIBIL</p>
              <p className="mt-1 text-sm text-slate-900">{loan.minCibil ?? '—'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Created At</p>
              <p className="mt-1 text-sm text-slate-900">{formatDate(loan.createdAt)}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-sm font-medium text-slate-500">Description</p>
              <p className="mt-1 text-sm leading-6 text-slate-700">
                {loan.description || '—'}
              </p>
            </div>
          </CardContent>
        </Card>

        <LoanApplicationsClient
          applications={applications}
          onUpdated={(updated) => {
            setApplications((current) =>
              current.map((item) => (item.id === updated.id ? updated : item))
            )
          }}
        />
      </div>

      <Card className="border border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle>Loan Applications</CardTitle>
        </CardHeader>
        <CardContent>
          {applications.length ? (
            <div className="space-y-4">
              {applications.map((application) => (
                <div key={application.id} className="rounded-2xl border border-slate-200 p-4">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center gap-3">
                        <p className="font-semibold text-slate-900">
                          {application.applicantName || 'Applicant'}
                        </p>
                        <StatusBadge status={application.status} />
                      </div>
                      <p className="text-sm text-slate-500">{application.email || '—'}</p>
                      <p className="text-sm text-slate-600">{application.company || '—'}</p>
                      <p className="text-xs text-slate-400">
                        Ref: {application.referenceCode || application.id}
                      </p>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="rounded-xl bg-slate-50 px-4 py-3">
                        <p className="text-xs uppercase tracking-[0.12em] text-slate-500">
                          Amount
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {formatMoney(application.requestedAmount)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 px-4 py-3">
                        <p className="text-xs uppercase tracking-[0.12em] text-slate-500">
                          Tenure
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {application.requestedTenure != null
                            ? `${application.requestedTenure} months`
                            : '—'}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 px-4 py-3">
                        <p className="text-xs uppercase tracking-[0.12em] text-slate-500">
                          Applied
                        </p>
                        <p className="mt-1 text-sm font-semibold text-slate-900">
                          {formatDate(application.appliedAt)}
                        </p>
                      </div>
                    </div>
                  </div>
                  {application.note ? (
                    <p className="mt-4 text-sm text-slate-700">{application.note}</p>
                  ) : null}
                  <div className="mt-4">
                    <Button variant="outline" size="sm" asChild>
                      <Link href={`/loan-management/applications/${application.id}`}>
                        Review
                      </Link>
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No applications for this loan yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
