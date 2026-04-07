export type SubscriptionPlan = 'Basic' | 'Premium' | 'Enterprise'
export type SubscriptionStatus = 'active' | 'expiring'

export type SubscriptionRecord = {
  id: number
  name: string
  plan: SubscriptionPlan
  startDate: string
  renewalDate: string
  amount: number
  status: SubscriptionStatus
  contactName: string
  email: string
  phone: string
  billingCycle: 'Monthly' | 'Yearly'
  seats: number
  modules: string[]
  paymentMethod: string
  lastPaymentDate: string
  notes: string
}

export const subscriptionStats = [
  {
    title: 'Total Subscribers',
    value: '2,847',
    change: '+15.3%',
    icon: 'Users',
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
  },
  {
    title: 'Active Subscriptions',
    value: '2,456',
    change: '+12.8%',
    icon: 'CreditCard',
    color: 'text-green-600',
    bgColor: 'bg-green-50',
  },
  {
    title: 'Monthly Revenue',
    value: 'Rs 8.4M',
    change: '+18.6%',
    icon: 'DollarSign',
    color: 'text-purple-600',
    bgColor: 'bg-purple-50',
  },
  {
    title: 'Growth Rate',
    value: '22.4%',
    change: '+4.2%',
    icon: 'TrendingUp',
    color: 'text-orange-600',
    bgColor: 'bg-orange-50',
  },
] as const

export const subscribers: SubscriptionRecord[] = [
  {
    id: 1,
    name: 'TechCorp Solutions',
    plan: 'Enterprise',
    startDate: '2024-01-15',
    renewalDate: '2025-01-15',
    amount: 99999,
    status: 'active',
    contactName: 'Aarav Mehta',
    email: 'finance@techcorp.com',
    phone: '+91 98765 10001',
    billingCycle: 'Yearly',
    seats: 120,
    modules: ['Corporate onboarding', 'Investor CRM', 'Audit logs', 'Priority support'],
    paymentMethod: 'Bank Transfer',
    lastPaymentDate: '2024-01-15',
    notes: 'Enterprise package with custom onboarding support.',
  },
  {
    id: 2,
    name: 'GreenEnergy Ltd',
    plan: 'Premium',
    startDate: '2024-02-10',
    renewalDate: '2025-02-10',
    amount: 49999,
    status: 'active',
    contactName: 'Nisha Verma',
    email: 'accounts@greenenergy.com',
    phone: '+91 98765 10002',
    billingCycle: 'Yearly',
    seats: 45,
    modules: ['KYC dashboard', 'Transactions', 'Notifications'],
    paymentMethod: 'UPI AutoPay',
    lastPaymentDate: '2024-02-10',
    notes: 'Premium plan with compliance reporting enabled.',
  },
  {
    id: 3,
    name: 'Finance Plus Inc',
    plan: 'Premium',
    startDate: '2024-01-22',
    renewalDate: '2025-01-22',
    amount: 49999,
    status: 'active',
    contactName: 'Ritika Shah',
    email: 'billing@financeplus.com',
    phone: '+91 98765 10003',
    billingCycle: 'Yearly',
    seats: 38,
    modules: ['Investor onboarding', 'Reports', 'Support desk'],
    paymentMethod: 'Net Banking',
    lastPaymentDate: '2024-01-22',
    notes: 'Using premium analytics and reporting bundle.',
  },
  {
    id: 4,
    name: 'StartupHub',
    plan: 'Basic',
    startDate: '2024-03-05',
    renewalDate: '2025-03-05',
    amount: 19999,
    status: 'active',
    contactName: 'Kunal Arora',
    email: 'ops@startuphub.com',
    phone: '+91 98765 10004',
    billingCycle: 'Yearly',
    seats: 12,
    modules: ['Core dashboard', 'KYC queue'],
    paymentMethod: 'Credit Card',
    lastPaymentDate: '2024-03-05',
    notes: 'Starter package with limited admin seats.',
  },
  {
    id: 5,
    name: 'Digital Solutions',
    plan: 'Premium',
    startDate: '2023-12-20',
    renewalDate: '2024-12-20',
    amount: 49999,
    status: 'expiring',
    contactName: 'Simran Kohli',
    email: 'renewals@digitalsolutions.com',
    phone: '+91 98765 10005',
    billingCycle: 'Yearly',
    seats: 26,
    modules: ['Transactions', 'Investor CRM', 'Support desk'],
    paymentMethod: 'Credit Card',
    lastPaymentDate: '2023-12-20',
    notes: 'Renewal reminder already sent to finance contact.',
  },
]

export function getSubscriptionById(id: number) {
  return subscribers.find((subscriber) => subscriber.id === id)
}
