export type SupportTicketPriority = 'high' | 'medium' | 'low'
export type SupportTicketStatus = 'open' | 'in-progress' | 'resolved'

export type SupportTicketRecord = {
  id: string
  customer: string
  email: string
  phone: string
  subject: string
  category: string
  priority: SupportTicketPriority
  status: SupportTicketStatus
  createdDate: string
  assignedTo: string
  source: 'corporate' | 'investor'
  accountId: string
  lastReplyAt: string
  customerMessage: string
}

export const supportTickets: SupportTicketRecord[] = [
  {
    id: 'TKT-1001',
    customer: 'Rajesh Kumar',
    email: 'rajesh.k@email.com',
    phone: '+91 98765 11111',
    subject: 'Unable to complete KYC verification',
    category: 'KYC',
    priority: 'high',
    status: 'open',
    createdDate: '2024-03-24 10:30 AM',
    assignedTo: 'Support Team A',
    source: 'investor',
    accountId: 'INV001',
    lastReplyAt: '2024-03-24 10:30 AM',
    customerMessage:
      "I'm experiencing difficulties completing my KYC verification. The document upload keeps failing with an error message. I've tried uploading my Aadhaar card multiple times but it doesn't seem to work. Please help me resolve this issue as soon as possible.",
  },
  {
    id: 'TKT-1002',
    customer: 'Priya Sharma',
    email: 'priya.s@email.com',
    phone: '+91 98765 22222',
    subject: 'Loan approval status query',
    category: 'Loans',
    priority: 'medium',
    status: 'in-progress',
    createdDate: '2024-03-24 09:15 AM',
    assignedTo: 'Support Team B',
    source: 'corporate',
    accountId: 'CORP002',
    lastReplyAt: '2024-03-24 11:05 AM',
    customerMessage:
      'We submitted our corporate loan documents last week and would like an update on the approval timeline. Please confirm whether any additional documents are pending from our side.',
  },
  {
    id: 'TKT-1003',
    customer: 'Amit Patel',
    email: 'amit.p@email.com',
    phone: '+91 98765 33333',
    subject: 'Payment gateway issue',
    category: 'Technical',
    priority: 'high',
    status: 'open',
    createdDate: '2024-03-24 08:45 AM',
    assignedTo: 'Technical Team',
    source: 'investor',
    accountId: 'INV003',
    lastReplyAt: '2024-03-24 08:45 AM',
    customerMessage:
      'My payment keeps failing at the final step when I try to complete an investment order. The amount gets blocked briefly and then reversed. Please check if there is any issue with the gateway.',
  },
  {
    id: 'TKT-1004',
    customer: 'Sunita Verma',
    email: 'sunita.v@email.com',
    phone: '+91 98765 44444',
    subject: 'Account statement request',
    category: 'Account',
    priority: 'low',
    status: 'resolved',
    createdDate: '2024-03-23 04:20 PM',
    assignedTo: 'Support Team A',
    source: 'corporate',
    accountId: 'CORP004',
    lastReplyAt: '2024-03-23 05:10 PM',
    customerMessage:
      'Please share the latest account statement for our corporate dashboard and confirm whether it includes all transactions through the end of the month.',
  },
  {
    id: 'TKT-1005',
    customer: 'Vikram Singh',
    email: 'vikram.s@email.com',
    phone: '+91 98765 55555',
    subject: 'Interest rate clarification',
    category: 'General',
    priority: 'low',
    status: 'in-progress',
    createdDate: '2024-03-23 02:10 PM',
    assignedTo: 'Support Team C',
    source: 'investor',
    accountId: 'INV005',
    lastReplyAt: '2024-03-23 03:00 PM',
    customerMessage:
      'I would like clarification on the current interest rates shown in the app for fixed deposit products and whether senior citizen benefits are already included in those numbers.',
  },
]

export function getSupportTicketById(id: string) {
  return supportTickets.find((ticket) => ticket.id === id)
}
