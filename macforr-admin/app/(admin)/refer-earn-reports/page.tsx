'use client'

import { DollarSign, Gift, TrendingUp, Users } from 'lucide-react'

import TableActionMenu from '@/components/TableActionMenu'
import PaginatedStaticTable from '@/components/PaginatedStaticTable'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { topReferrers } from '@/lib/refer-earn-data'

const stats = [
  {
    title: 'Total Referrals',
    value: '3,456',
    icon: Users,
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
  },
  {
    title: 'Successful Conversions',
    value: '2,134',
    icon: TrendingUp,
    color: 'text-green-600',
    bgColor: 'bg-green-50',
  },
  {
    title: 'Total Rewards Paid',
    value: 'Rs 4.2M',
    icon: DollarSign,
    color: 'text-purple-600',
    bgColor: 'bg-purple-50',
  },
  {
    title: 'Active Referrers',
    value: '1,847',
    icon: Gift,
    color: 'text-orange-600',
    bgColor: 'bg-orange-50',
  },
] as const

function formatCurrency(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export default function ReferEarnReports() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon

          return (
            <Card key={stat.title}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-gray-600">{stat.title}</p>
                    <p className="mt-2 text-2xl font-bold text-gray-900">{stat.value}</p>
                  </div>
                  <div className={`${stat.bgColor} rounded-lg p-3`}>
                    <Icon className={`h-6 w-6 ${stat.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Card>
        <CardContent className="p-5">
          <p className="text-sm leading-6 text-slate-600">
            Investors can use earned referral rewards in two ways: withdraw them through their configured payout method,
            or use the reward balance within the app to buy unlisted shares and other investment products.
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Top Referrers</CardTitle>
        </CardHeader>
        <CardContent>
          <PaginatedStaticTable
            headers={['Rank', 'Name', 'Total Referrals', 'Conversions', 'Conversion Rate', 'Rewards Earned', 'Actions']}
            rows={topReferrers.map((referrer, index) => ({
              key: referrer.id,
              cells: [
                <Badge
                  key={`${referrer.id}-rank`}
                  variant="secondary"
                  className={
                    index === 0
                      ? 'bg-yellow-100 text-yellow-700'
                      : index === 1
                        ? 'bg-gray-200 text-gray-700'
                        : index === 2
                          ? 'bg-orange-100 text-orange-700'
                          : ''
                  }
                >
                  #{index + 1}
                </Badge>,
                <div key={`${referrer.id}-name`}>
                  <p className="font-medium text-gray-900">{referrer.name}</p>
                  <p className="text-sm text-gray-500">{referrer.email}</p>
                </div>,
                <span key={`${referrer.id}-referrals`} className="font-semibold">{referrer.referrals}</span>,
                <span key={`${referrer.id}-conversions`} className="font-semibold text-green-600">{referrer.conversions}</span>,
                <Badge key={`${referrer.id}-rate`} variant="secondary" className="bg-blue-100 text-blue-700">
                  {referrer.conversionRate}
                </Badge>,
                <span key={`${referrer.id}-rewards`} className="font-semibold text-purple-600">
                  {formatCurrency(referrer.rewards)}
                </span>,
                <TableActionMenu
                  key={`${referrer.id}-action`}
                  items={[
                    {
                      label: 'View',
                      href: `/refer-earn-reports/${referrer.id}`,
                    },
                  ]}
                />,
              ],
            }))}
            emptyMessage="No referrer records available."
            pageSize={10}
          />
        </CardContent>
      </Card>
    </div>
  )
}
