import { notFound } from 'next/navigation'
import {
  BadgeIndianRupee,
  CalendarClock,
  Gift,
  Percent,
  Users,
} from 'lucide-react'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { getReferrerById } from '@/lib/refer-earn-data'
import ReferralHistoryTable from './referral-history-table'

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export default async function ReferEarnDetailsPage(
  props: PageProps<'/refer-earn-reports/[id]'>,
) {
  const { id } = await props.params
  const referrer = getReferrerById(Number(id))

  if (!referrer) {
    notFound()
  }

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-slate-950 via-slate-900 to-purple-900 px-6 py-7 text-white shadow-xl">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-4">
            <div className="space-y-2">
              <h1 className="text-3xl font-semibold tracking-tight">{referrer.name}</h1>
              <p className="max-w-3xl text-sm text-slate-300">
                Referrer performance view with referral code, conversions, earned rewards, payout context,
                and how investors can use rewards inside the app.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
              <Users className="mb-2 h-5 w-5 text-blue-200" />
              <p className="text-xs uppercase tracking-[0.18em] text-slate-300">Referrals</p>
              <p className="mt-1 text-sm font-medium">{referrer.referrals}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
              <BadgeIndianRupee className="mb-2 h-5 w-5 text-emerald-200" />
              <p className="text-xs uppercase tracking-[0.18em] text-slate-300">Rewards</p>
              <p className="mt-1 text-sm font-medium">{formatCurrency(referrer.rewards)}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 px-4 py-3 backdrop-blur">
              <Percent className="mb-2 h-5 w-5 text-amber-200" />
              <p className="text-xs uppercase tracking-[0.18em] text-slate-300">Conversion</p>
              <p className="mt-1 text-sm font-medium">{referrer.conversionRate}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Referral Code</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{referrer.referralCode}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Joined At</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{referrer.joinedAt}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Payout Method</p>
            <p className="mt-1 text-lg font-semibold text-slate-900">{referrer.payoutMethod}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Status</p>
            <p className="mt-1 text-lg font-semibold capitalize text-slate-900">{referrer.status}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_0.95fr]">
        <Card>
          <CardHeader>
            <CardTitle>Referrer Profile</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-slate-500">Name</p>
              <p className="mt-1 text-sm text-slate-900">{referrer.name}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Email</p>
              <p className="mt-1 text-sm text-slate-900">{referrer.email}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Total Referrals</p>
              <p className="mt-1 text-sm text-slate-900">{referrer.referrals}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Successful Conversions</p>
              <p className="mt-1 text-sm text-slate-900">{referrer.conversions}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Rewards Earned</p>
              <p className="mt-1 text-sm text-slate-900">{formatCurrency(referrer.rewards)}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Conversion Rate</p>
              <p className="mt-1 text-sm text-slate-900">{referrer.conversionRate}</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Reward Usage</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-white p-2 shadow-sm">
                  <Gift className="h-5 w-5 text-slate-700" />
                </div>
                <div>
                  <p className="font-medium text-slate-900">{referrer.payoutMethod}</p>
                  <p className="text-sm text-slate-500">Rewards can be withdrawn using this route</p>
                </div>
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-900">In-app reward usage</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {referrer.rewardUsage.map((item) => (
                  <div
                    key={item}
                    className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700"
                  >
                    {item}
                  </div>
                ))}
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-sm font-medium text-slate-900">Reward formula</p>
              <p className="mt-2 text-sm leading-6 text-slate-700">
                If a referred investor joins and buys an investment product, the referrer earns{' '}
                <span className="font-semibold">{referrer.rewardRate}%</span> of that investment amount as a reward.
              </p>
              <p className="mt-2 text-sm text-slate-600">
                Example: if a referred investor buys shares worth {formatCurrency(2000)}, the referrer earns{' '}
                {formatCurrency((2000 * referrer.rewardRate) / 100)}.
              </p>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-white p-2 shadow-sm">
                  <CalendarClock className="h-5 w-5 text-slate-700" />
                </div>
                <div>
                  <p className="font-medium text-slate-900">{referrer.joinedAt}</p>
                  <p className="text-sm text-slate-500">Program onboarding date</p>
                </div>
              </div>
            </div>
            <div className="rounded-2xl bg-slate-50 p-4 text-sm leading-6 text-slate-700">
              {referrer.notes}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Referral History</CardTitle>
          <CardDescription>
            Track who joined under this referral code and the reward earned when they invested.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ReferralHistoryTable
            rewardRate={referrer.rewardRate}
            referralHistory={referrer.referralHistory}
          />
        </CardContent>
      </Card>
    </div>
  )
}
