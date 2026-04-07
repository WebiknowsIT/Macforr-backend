import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, Headphones, Mail, Phone, UserCircle2 } from 'lucide-react'

import ReplyClient from '@/app/(admin)/support/[id]/reply-client'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { getSupportTicketById } from '@/lib/support-data'

type SupportDetailPageProps = {
  params: Promise<{
    id: string
  }>
}

const priorityStyles = {
  high: 'bg-red-100 text-red-700',
  medium: 'bg-yellow-100 text-yellow-700',
  low: 'bg-blue-100 text-blue-700',
} as const

const statusStyles = {
  resolved: 'bg-green-100 text-green-700',
  'in-progress': 'bg-blue-100 text-blue-700',
  open: 'bg-orange-100 text-orange-700',
} as const

export default async function SupportDetailPage({ params }: SupportDetailPageProps) {
  const { id } = await params
  const ticket = getSupportTicketById(id)

  if (!ticket) {
    notFound()
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_380px]">
        <div className="space-y-6">
          <Card className="overflow-hidden border-slate-200">
            <CardContent className="bg-slate-950 p-8 text-white">
              <div className="flex items-start gap-4">
                <div className="rounded-2xl border border-white/10 bg-white/10 p-3">
                  <Headphones className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Ticket ID</p>
                  <h2 className="mt-2 text-3xl font-semibold">{ticket.id}</h2>
                  <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-300">
                    Review the support request, confirm customer context, and send your reply from the same screen.
                  </p>
                </div>
                <div className="flex gap-2">
                  <Badge variant="secondary" className={priorityStyles[ticket.priority]}>
                    {ticket.priority}
                  </Badge>
                  <Badge variant="secondary" className={statusStyles[ticket.status]}>
                    {ticket.status}
                  </Badge>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Customer Message</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm leading-7 text-slate-700">{ticket.customerMessage}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Reply to Customer</CardTitle>
            </CardHeader>
            <CardContent>
              <ReplyClient ticket={ticket} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Customer Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center gap-3">
                <UserCircle2 className="h-5 w-5 text-slate-500" />
                <div>
                  <p className="text-sm text-slate-500">Customer</p>
                  <p className="font-medium text-slate-900">{ticket.customer}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="h-5 w-5 text-slate-500" />
                <div>
                  <p className="text-sm text-slate-500">Email</p>
                  <p className="font-medium text-slate-900">{ticket.email}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="h-5 w-5 text-slate-500" />
                <div>
                  <p className="text-sm text-slate-500">Phone</p>
                  <p className="font-medium text-slate-900">{ticket.phone}</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Ticket Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm text-slate-500">Category</p>
                <p className="font-medium text-slate-900">{ticket.category}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Assigned To</p>
                <p className="font-medium text-slate-900">{ticket.assignedTo}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Created</p>
                <p className="font-medium text-slate-900">{ticket.createdDate}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Last Reply</p>
                <p className="font-medium text-slate-900">{ticket.lastReplyAt}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Source</p>
                <p className="font-medium capitalize text-slate-900">
                  {ticket.source} ({ticket.accountId})
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
