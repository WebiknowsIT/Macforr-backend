'use client'

import { CreditCard, DollarSign, TrendingUp, Users } from 'lucide-react'

import TableActionMenu from '@/components/TableActionMenu'
import PaginatedStaticTable from '@/components/PaginatedStaticTable'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { subscribers } from '@/lib/subscription-data'

const subscriptionStats = [
  {
    title: 'Total Subscribers',
    value: '2,847',
    change: '+15.3%',
    icon: Users,
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
  },
  {
    title: 'Active Subscriptions',
    value: '2,456',
    change: '+12.8%',
    icon: CreditCard,
    color: 'text-green-600',
    bgColor: 'bg-green-50',
  },
  {
    title: 'Monthly Revenue',
    value: 'Rs 8.4M',
    change: '+18.6%',
    icon: DollarSign,
    color: 'text-purple-600',
    bgColor: 'bg-purple-50',
  },
  {
    title: 'Growth Rate',
    value: '22.4%',
    change: '+4.2%',
    icon: TrendingUp,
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

export default function SubscriptionReport() {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {subscriptionStats.map((stat) => {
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
        <CardHeader>
          <CardTitle>Recent Subscriptions</CardTitle>
        </CardHeader>
        <CardContent>
          <PaginatedStaticTable
            headers={['Subscriber', 'Plan', 'Start Date', 'Renewal Date', 'Amount', 'Status', 'Actions']}
            rows={subscribers.map((subscriber) => ({
              key: subscriber.id,
              cells: [
                <span key={`${subscriber.id}-name`} className="font-medium text-gray-900">{subscriber.name}</span>,
                <Badge
                  key={`${subscriber.id}-plan`}
                  variant="secondary"
                  className={
                    subscriber.plan === 'Enterprise'
                      ? 'bg-purple-100 text-purple-700'
                      : subscriber.plan === 'Premium'
                        ? 'bg-blue-100 text-blue-700'
                        : 'bg-gray-100 text-gray-700'
                  }
                >
                  {subscriber.plan}
                </Badge>,
                <span key={`${subscriber.id}-start`}>{subscriber.startDate}</span>,
                <span key={`${subscriber.id}-renewal`}>{subscriber.renewalDate}</span>,
                <span key={`${subscriber.id}-amount`} className="font-semibold">{formatCurrency(subscriber.amount)}</span>,
                <Badge
                  key={`${subscriber.id}-status`}
                  variant={subscriber.status === 'active' ? 'default' : 'secondary'}
                  className={
                    subscriber.status === 'active'
                      ? 'bg-green-100 text-green-700 hover:bg-green-100'
                      : 'bg-orange-100 text-orange-700 hover:bg-orange-100'
                  }
                >
                  {subscriber.status}
                </Badge>,
                <TableActionMenu
                  key={`${subscriber.id}-action`}
                  items={[
                    {
                      label: 'View',
                      href: `/subscription/${subscriber.id}`,
                    },
                  ]}
                />,
              ],
            }))}
            emptyMessage="No subscription records available."
            pageSize={10}
          />
        </CardContent>
      </Card>
    </div>
  )
}
