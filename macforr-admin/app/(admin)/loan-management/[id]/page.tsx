import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'

import { LoanApplicationsClient } from './review-client'
import { StatusBadge } from '@/components/StatusBadge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getApplicationsByLoanId, getLoanById } from '@/lib/loan-data'

export default async function LoanDetailPage(props: PageProps<'/loan-management/[id]'>) {
  const { id } = await props.params
  const loan = getLoanById(id)

  if (!loan) {
    notFound()
  }

  const applications = getApplicationsByLoanId(loan.id)

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-slate-950 via-slate-900 to-blue-900 px-6 py-7 text-white shadow-xl">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight">{loan.title}</h1>
            <StatusBadge status={loan.status} className="border-white/20 bg-white/10 text-white" />
          </div>
          <p className="max-w-3xl text-sm text-slate-300">
            Admin loan view with product information, submitted applications, approval actions, and
            follow-up workflow.
          </p>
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
            <p className="text-sm text-gray-600">Amount Range</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{loan.amountRange}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Interest Rate</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{loan.interestRate}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6">
        <Card className="border border-slate-200 shadow-sm">
          <CardHeader>
            <CardTitle>Loan Information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-slate-500">Category</p>
              <p className="mt-1 text-sm text-slate-900">{loan.category}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Industry</p>
              <p className="mt-1 text-sm text-slate-900">{loan.industry.join(', ')}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Tenure</p>
              <p className="mt-1 text-sm text-slate-900">{loan.tenure}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Minimum CIBIL</p>
              <p className="mt-1 text-sm text-slate-900">{loan.minCibil}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Created At</p>
              <p className="mt-1 text-sm text-slate-900">{loan.createdAt}</p>
            </div>
            <div className="sm:col-span-2">
              <p className="text-sm font-medium text-slate-500">Description</p>
              <p className="mt-1 text-sm leading-6 text-slate-700">{loan.description}</p>
            </div>
          </CardContent>
        </Card>

        <LoanApplicationsClient applications={applications} />
      </div>

      <Card className="border border-slate-200 shadow-sm">
        <CardHeader>
          <CardTitle>Loan Applications</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {applications.map((application) => (
              <div key={application.id} className="rounded-2xl border border-slate-200 p-4">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <p className="font-semibold text-slate-900">{application.applicantName}</p>
                      <StatusBadge status={application.status} />
                    </div>
                    <p className="text-sm text-slate-500">{application.email}</p>
                    <p className="text-sm text-slate-600">{application.company}</p>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-slate-50 px-4 py-3">
                      <p className="text-xs uppercase tracking-[0.12em] text-slate-500">Amount</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        Rs {application.requestedAmount.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 px-4 py-3">
                      <p className="text-xs uppercase tracking-[0.12em] text-slate-500">Income</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        Rs {application.monthlyIncome.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <div className="rounded-xl bg-slate-50 px-4 py-3">
                      <p className="text-xs uppercase tracking-[0.12em] text-slate-500">CIBIL</p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">{application.cibilScore}</p>
                    </div>
                  </div>
                </div>
                <p className="mt-4 text-sm text-slate-700">{application.note}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
