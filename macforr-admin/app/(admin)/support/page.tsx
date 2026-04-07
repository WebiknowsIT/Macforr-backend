'use client'

import { AlertCircle, CheckCircle, Clock, Headphones } from 'lucide-react'

import TableActionMenu from '@/components/TableActionMenu'
import PaginatedStaticTable from '@/components/PaginatedStaticTable'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { supportTickets } from '@/lib/support-data'

const priorityStyles = {
  high: 'bg-red-100 text-red-700',
  medium: 'bg-yellow-100 text-yellow-700',
  low: 'bg-blue-100 text-blue-700',
} as const

const statusStyles = {
  resolved: 'bg-green-100 text-green-700 hover:bg-green-100',
  'in-progress': 'bg-blue-100 text-blue-700 hover:bg-blue-100',
  open: 'bg-orange-100 text-orange-700 hover:bg-orange-100',
} as const

export default function Support() {
  const stats = [
    {
      title: 'Open Tickets',
      value: supportTickets.filter((ticket) => ticket.status === 'open').length,
      icon: Clock,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50',
    },
    {
      title: 'In Progress',
      value: supportTickets.filter((ticket) => ticket.status === 'in-progress').length,
      icon: Headphones,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
    },
    {
      title: 'Resolved',
      value: supportTickets.filter((ticket) => ticket.status === 'resolved').length,
      icon: CheckCircle,
      color: 'text-green-600',
      bgColor: 'bg-green-50',
    },
    {
      title: 'High Priority',
      value: supportTickets.filter((ticket) => ticket.priority === 'high').length,
      icon: AlertCircle,
      color: 'text-red-600',
      bgColor: 'bg-red-50',
    },
  ] as const

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon

          return (
            <Card key={stat.title}>
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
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
          <CardTitle>Support Tickets</CardTitle>
        </CardHeader>
        <CardContent>
          <PaginatedStaticTable
            headers={['Ticket ID', 'Customer', 'Subject', 'Category', 'Priority', 'Status', 'Created', 'Actions']}
            rows={supportTickets.map((ticket) => ({
              key: ticket.id,
              cells: [
                <span key={`${ticket.id}-id`} className="font-mono text-sm">{ticket.id}</span>,
                <div key={`${ticket.id}-customer`}>
                  <p className="font-medium text-gray-900">{ticket.customer}</p>
                  <p className="text-sm text-gray-500">{ticket.email}</p>
                </div>,
                <div key={`${ticket.id}-subject`} className="max-w-xs">
                  <p className="truncate">{ticket.subject}</p>
                </div>,
                <Badge key={`${ticket.id}-category`} variant="outline">{ticket.category}</Badge>,
                <Badge key={`${ticket.id}-priority`} variant="secondary" className={priorityStyles[ticket.priority]}>
                  {ticket.priority}
                </Badge>,
                <Badge
                  key={`${ticket.id}-status`}
                  variant={ticket.status === 'resolved' ? 'default' : 'secondary'}
                  className={statusStyles[ticket.status]}
                >
                  {ticket.status}
                </Badge>,
                <span key={`${ticket.id}-created`} className="text-sm text-gray-600">{ticket.createdDate}</span>,
                <TableActionMenu
                  key={`${ticket.id}-action`}
                  items={[
                    {
                      label: 'View',
                      href: `/support/${ticket.id}`,
                    },
                  ]}
                />,
              ],
            }))}
            emptyMessage="No support tickets available."
            pageSize={10}
          />
        </CardContent>
      </Card>
    </div>
  )
}
