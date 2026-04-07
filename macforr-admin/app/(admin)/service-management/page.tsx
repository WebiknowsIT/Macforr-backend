'use client'

import { useState } from 'react'
import { Activity, AlertCircle, CheckCircle, Edit, PlusCircle, Settings } from 'lucide-react'

import DataTable, { Column } from '@/components/DataTable'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'

type ServiceStatus = 'active' | 'maintenance' | 'disabled'

type ServiceRecord = {
  id: number
  name: string
  category: string
  status: ServiceStatus
  version: string
  uptime: string
  requests: string
  lastUpdated: string
  enabled: boolean
}

const servicesData: ServiceRecord[] = [
  {
    id: 1,
    name: 'Personal Loan',
    category: 'Lending',
    status: 'active',
    version: 'v2.5.0',
    uptime: '99.8%',
    requests: '24.5K',
    lastUpdated: '2024-03-15',
    enabled: true,
  },
  {
    id: 2,
    name: 'Business Loan',
    category: 'Lending',
    status: 'active',
    version: 'v2.3.1',
    uptime: '99.6%',
    requests: '18.2K',
    lastUpdated: '2024-03-10',
    enabled: true,
  },
  {
    id: 3,
    name: 'KYC Verification',
    category: 'Compliance',
    status: 'active',
    version: 'v3.1.0',
    uptime: '99.9%',
    requests: '45.8K',
    lastUpdated: '2024-03-20',
    enabled: true,
  },
  {
    id: 4,
    name: 'Payment Gateway',
    category: 'Payments',
    status: 'active',
    version: 'v4.2.0',
    uptime: '99.7%',
    requests: '67.3K',
    lastUpdated: '2024-03-18',
    enabled: true,
  },
  {
    id: 5,
    name: 'Credit Score Check',
    category: 'Analytics',
    status: 'maintenance',
    version: 'v1.8.2',
    uptime: '95.2%',
    requests: '12.4K',
    lastUpdated: '2024-03-22',
    enabled: true,
  },
  {
    id: 6,
    name: 'Email Notifications',
    category: 'Communication',
    status: 'active',
    version: 'v2.0.5',
    uptime: '99.5%',
    requests: '156.2K',
    lastUpdated: '2024-03-12',
    enabled: true,
  },
  {
    id: 7,
    name: 'SMS Notifications',
    category: 'Communication',
    status: 'active',
    version: 'v2.0.5',
    uptime: '98.9%',
    requests: '89.7K',
    lastUpdated: '2024-03-12',
    enabled: true,
  },
  {
    id: 8,
    name: 'Document Upload',
    category: 'Storage',
    status: 'maintenance',
    version: 'v1.5.0',
    uptime: '97.3%',
    requests: '34.6K',
    lastUpdated: '2024-03-23',
    enabled: true,
  },
  {
    id: 9,
    name: 'Referral Program',
    category: 'Marketing',
    status: 'active',
    version: 'v1.2.0',
    uptime: '99.4%',
    requests: '8.9K',
    lastUpdated: '2024-03-05',
    enabled: true,
  },
  {
    id: 10,
    name: 'Customer Support Chat',
    category: 'Support',
    status: 'disabled',
    version: 'v1.0.1',
    uptime: '0%',
    requests: '0',
    lastUpdated: '2024-02-28',
    enabled: false,
  },
]

const statusStyles: Record<ServiceStatus, string> = {
  active: 'bg-green-100 text-green-700',
  maintenance: 'bg-orange-100 text-orange-700',
  disabled: 'bg-slate-100 text-slate-700',
}

export default function ServiceManagement() {
  const [services, setServices] = useState(servicesData)

  const toggleService = (id: number) => {
    setServices((currentServices) =>
      currentServices.map((service) =>
        service.id === id
          ? {
              ...service,
              enabled: !service.enabled,
              status: !service.enabled ? 'active' : 'disabled',
            }
          : service
      )
    )
  }

  const stats = [
    {
      title: 'Total Services',
      value: services.length,
      icon: Settings,
      color: 'text-blue-600',
      bgColor: 'bg-blue-50',
    },
    {
      title: 'Active Services',
      value: services.filter((service) => service.status === 'active').length,
      icon: CheckCircle,
      color: 'text-green-600',
      bgColor: 'bg-green-50',
    },
    {
      title: 'Under Maintenance',
      value: services.filter((service) => service.status === 'maintenance').length,
      icon: AlertCircle,
      color: 'text-orange-600',
      bgColor: 'bg-orange-50',
    },
    {
      title: 'Disabled',
      value: services.filter((service) => service.status === 'disabled').length,
      icon: Activity,
      color: 'text-slate-600',
      bgColor: 'bg-slate-50',
    },
  ] as const

  const columns: Column<ServiceRecord>[] = [
    {
      key: 'name',
      header: 'Service',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.name}</p>
          <p className="text-sm text-slate-500">{row.category}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge variant="secondary" className={`capitalize ${statusStyles[row.status]}`}>
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'lastUpdated',
      header: 'Last Updated',
      render: (row) => <span className="text-sm text-slate-600">{row.lastUpdated}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      sortable: false,
      searchable: false,
      render: () => (
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm">
            <Edit className="h-4 w-4" />
            Edit
          </Button>
        </div>
      ),
    },
  ]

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
          <CardTitle>All Services</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            data={services}
            columns={columns}
            searchPlaceholder="Search services by name, category, version, or status..."
          />
        </CardContent>
      </Card>
    </div>
  )
}
