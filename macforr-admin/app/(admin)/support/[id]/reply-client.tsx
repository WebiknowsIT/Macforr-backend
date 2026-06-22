'use client'

import { useState } from 'react'
import { CheckCircle, Send } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import type { SupportTicketRecord } from '@/lib/support-data'

type ReplyClientProps = {
  ticket: SupportTicketRecord
}

export default function ReplyClient({ ticket }: ReplyClientProps) {
  const [replyMessage, setReplyMessage] = useState('')
  const [status, setStatus] = useState(ticket.status)
  const [savedMessage, setSavedMessage] = useState('')

  const handleSendReply = () => {
    if (!replyMessage.trim()) {
      return
    }

    if (status === 'open') {
      setStatus('in-progress')
    }

    setSavedMessage('Reply saved and ticket updated locally.')
    setReplyMessage('')
  }

  const handleResolveTicket = () => {
    setStatus('resolved')
    setSavedMessage('Ticket marked as resolved locally.')
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-sm font-medium text-slate-600">Current workflow status</p>
        <p className="mt-2 text-lg font-semibold capitalize text-slate-900">{status}</p>
      </div>

      <div>
        <Label htmlFor="reply">Your Reply</Label>
        <Textarea
          id="reply"
          placeholder="Type your response to the customer..."
          rows={6}
          value={replyMessage}
          onChange={(event) => {
            setReplyMessage(event.target.value)
            setSavedMessage('')
          }}
          className="mt-2"
        />
      </div>

      {savedMessage ? <p className="text-sm text-green-600">{savedMessage}</p> : null}

      <div className="flex flex-wrap gap-3">
        <Button variant="primary" onClick={handleSendReply} disabled={!replyMessage.trim()}>
          <Send className="h-4 w-4" />
          Send Reply
        </Button>
        {status !== 'resolved' ? (
          <Button variant="outline" onClick={handleResolveTicket} className="text-green-600 hover:text-green-700">
            <CheckCircle className="h-4 w-4" />
            Mark as Resolved
          </Button>
        ) : null}
      </div>
    </div>
  )
}
