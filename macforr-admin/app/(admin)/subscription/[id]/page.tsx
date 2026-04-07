import Link from 'next/link'
import { notFound } from 'next/navigation'
import {
  ArrowLeft,
  BadgeIndianRupee,
  CalendarClock,
  CreditCard,
  Layers3,
  Mail,
  Phone,
  Users,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getSubscriptionById } from '@/lib/subscription-data'

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export default async function SubscriptionDetailsPage(
  props: PageProps<'/subscription/[id]'>,
) {
  const { id } = await props.params
  const subscription = getSubscriptionById(Number(id))

  if (!subscription) {
    notFound()
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-slate-950 via-slate-900 to-indigo-900 px-6 py-7 text-white shadow-xl">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-3xl font-semibold tracking-tight">{subscription.name}</h1>
                <span
                  className={`inline-flex rounded-full px-3 py-1 text-sm font-medium ${
                    subscription.status === 'active'
                      ? 'bg-green-100 text-green-700'
                      : 'bg-orange-100 text-orange-700'
                  }`}
                >
                  {subscription.status}
                </span>
              </div>
              <p className="max-w-3xl text-sm text-slate-300">
                Subscription profile with plan details, billing metadata, enabled modules, and
                renewal information.
              </p>
            </div>
          </div>

          <div className="grid gap-3 lg:grid-cols-2">
            <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
              <CreditCard className="mb-2 h-5 w-5 text-blue-200" />
              <p className="text-xs uppercase tracking-[0.18em] text-slate-300">Plan</p>
              <p className="mt-1 text-sm font-medium">{subscription.plan}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
              <BadgeIndianRupee className="mb-2 h-5 w-5 text-emerald-200" />
              <p className="text-xs uppercase tracking-[0.18em] text-slate-300">Amount</p>
              <p className="mt-1 text-sm font-medium">{formatCurrency(subscription.amount)}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Billing Cycle</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{subscription.billingCycle}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Start Date</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{subscription.startDate}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Renewal Date</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{subscription.renewalDate}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Last Payment</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{subscription.lastPaymentDate}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
        <Card>
          <CardHeader>
            <CardTitle>Subscriber Information</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-slate-500">Company Name</p>
              <p className="mt-1 text-sm text-slate-900">{subscription.name}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Contact Person</p>
              <p className="mt-1 text-sm text-slate-900">{subscription.contactName}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Email</p>
              <p className="mt-1 flex items-center gap-2 text-sm text-slate-900">
                <Mail className="h-4 w-4 text-slate-500" />
                {subscription.email}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Phone</p>
              <p className="mt-1 flex items-center gap-2 text-sm text-slate-900">
                <Phone className="h-4 w-4 text-slate-500" />
                {subscription.phone}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Payment Method</p>
              <p className="mt-1 text-sm text-slate-900">{subscription.paymentMethod}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Status</p>
              <p className="mt-1 text-sm text-slate-900 capitalize">{subscription.status}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Plan Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Plan Name</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">{subscription.plan}</p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Subscription Amount</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">
                {formatCurrency(subscription.amount)}
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm text-slate-500">Licensed Seats</p>
              <p className="mt-1 text-lg font-semibold text-slate-900">{subscription.seats}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Enabled Modules</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {subscription.modules.map((module) => (
            <div key={module} className="rounded-2xl border border-slate-200 p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-slate-100 p-2 text-slate-700">
                  <Layers3 className="h-4 w-4" />
                </div>
                <p className="text-sm font-medium text-slate-900">{module}</p>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}
