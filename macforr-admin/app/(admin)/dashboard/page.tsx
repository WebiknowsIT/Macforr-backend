'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import {
  Building2,
  CreditCard,
  FileText,
  IndianRupee,
  RefreshCw,
  Users,
  UserCheck,
} from 'lucide-react'
import toast from 'react-hot-toast'

import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { PageLoader } from '@/components/ui/page-loader'
import { useMinimumLoading } from '@/hooks/use-minimum-loading'
import { getAdminDashboard } from '@/services/admin-api/dashboard'
import type {
  DashboardData,
  DashboardPeriod,
} from '@/types/dashboard'

const PIE_COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#0ea5e9']

function formatNumber(value: number) {
  return Number(value || 0).toLocaleString('en-IN')
}

function formatCurrency(value: number) {
  return `₹${Number(value || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 0,
  })}`
}

function formatDateTime(value?: string) {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const currentYear = new Date().getFullYear()
const yearOptions = Array.from({ length: 5 }, (_, index) => currentYear - index)

export default function Dashboard() {
  const [period, setPeriod] = useState<DashboardPeriod>('monthly')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [year, setYear] = useState(String(currentYear))
  const [quarter, setQuarter] = useState(String(Math.floor(new Date().getMonth() / 3) + 1))
  const [data, setData] = useState<DashboardData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const showLoader = useMinimumLoading(isLoading && !data)

  const loadDashboard = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await getAdminDashboard({
        period,
        dateFrom: period === 'custom' ? dateFrom : undefined,
        dateTo: period === 'custom' ? dateTo : undefined,
        year: period === 'yearly' || period === 'quarterly' ? year : undefined,
        quarter: period === 'quarterly' ? quarter : undefined,
      })
      setData(response.data)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to fetch dashboard report.'
      )
    } finally {
      setIsLoading(false)
    }
  }, [dateFrom, dateTo, period, quarter, year])

  useEffect(() => {
    void loadDashboard()
  }, [loadDashboard])

  const overviewCards = useMemo(() => {
    if (!data) return []
    return [
      {
        title: 'Corporates',
        value: formatNumber(data.counts.corporates),
        subtitle: `+${formatNumber(data.periodStats.newCorporates)} in period`,
        icon: Building2,
        color: 'text-green-600',
        bgColor: 'bg-green-50',
      },
      {
        title: 'Investors',
        value: formatNumber(data.counts.investors),
        subtitle: `+${formatNumber(data.periodStats.newInvestors)} in period`,
        icon: Users,
        color: 'text-blue-600',
        bgColor: 'bg-blue-50',
      },
      {
        title: 'KYC Pending',
        value: formatNumber(data.counts.kycPending),
        subtitle: `${formatNumber(data.periodStats.kycPendingInvestors)} inv / ${formatNumber(data.periodStats.kycPendingCorporates)} corp`,
        icon: UserCheck,
        color: 'text-orange-600',
        bgColor: 'bg-orange-50',
      },
      {
        title: 'Active Users',
        value: formatNumber(data.counts.activeUsers),
        subtitle: `${formatNumber(data.counts.totalUsers)} total users`,
        icon: Users,
        color: 'text-indigo-600',
        bgColor: 'bg-indigo-50',
      },
    ]
  }, [data])

  const periodCards = useMemo(() => {
    if (!data) return []
    return [
      {
        title: 'New Users',
        value: formatNumber(data.periodStats.newUsers),
        icon: Users,
      },
      {
        title: 'Loan Applications',
        value: formatNumber(data.periodStats.loanApplications),
        icon: FileText,
      },
      {
        title: 'Transactions',
        value: formatNumber(data.periodStats.transactions),
        icon: IndianRupee,
      },
      {
        title: 'Txn Volume',
        value: formatCurrency(data.periodStats.transactionVolume),
        icon: IndianRupee,
      },
      {
        title: 'Card Applications',
        value: formatNumber(data.periodStats.cardApplications),
        icon: CreditCard,
      },
      {
        title: 'Cards Assigned',
        value: formatNumber(data.periodStats.cardsAssigned),
        icon: CreditCard,
      },
    ]
  }, [data])

  if (showLoader) {
    return <PageLoader />
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Report Dashboard</h1>
          <p className="mt-1 text-sm text-slate-500">
            {data?.filters.label || 'Platform overview'} · {data?.filters.dateFrom} to{' '}
            {data?.filters.dateTo}
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="min-w-[160px] space-y-1.5">
            <Label>Period</Label>
            <Select
              value={period}
              onValueChange={(value) => setPeriod(value as DashboardPeriod)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Select period" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="7d">Last 7 days</SelectItem>
                <SelectItem value="30d">Last 30 days</SelectItem>
                <SelectItem value="monthly">This month</SelectItem>
                <SelectItem value="quarterly">Quarterly</SelectItem>
                <SelectItem value="yearly">Yearly</SelectItem>
                <SelectItem value="custom">Custom range</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {period === 'quarterly' ? (
            <>
              <div className="min-w-[120px] space-y-1.5">
                <Label>Year</Label>
                <Select value={year} onValueChange={setYear}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {yearOptions.map((option) => (
                      <SelectItem key={option} value={String(option)}>
                        {option}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="min-w-[120px] space-y-1.5">
                <Label>Quarter</Label>
                <Select value={quarter} onValueChange={setQuarter}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">Q1 (Jan–Mar)</SelectItem>
                    <SelectItem value="2">Q2 (Apr–Jun)</SelectItem>
                    <SelectItem value="3">Q3 (Jul–Sep)</SelectItem>
                    <SelectItem value="4">Q4 (Oct–Dec)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </>
          ) : null}

          {period === 'yearly' ? (
            <div className="min-w-[120px] space-y-1.5">
              <Label>Year</Label>
              <Select value={year} onValueChange={setYear}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {yearOptions.map((option) => (
                    <SelectItem key={option} value={String(option)}>
                      {option}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          {period === 'custom' ? (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="dateFrom">From</Label>
                <Input
                  id="dateFrom"
                  type="date"
                  value={dateFrom}
                  onChange={(event) => setDateFrom(event.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dateTo">To</Label>
                <Input
                  id="dateTo"
                  type="date"
                  value={dateTo}
                  onChange={(event) => setDateTo(event.target.value)}
                />
              </div>
            </>
          ) : null}

          <Button
            type="button"
            variant="outline"
            onClick={() => void loadDashboard()}
            disabled={isLoading}
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {overviewCards.map((stat) => {
          const Icon = stat.icon
          return (
            <Card key={stat.title}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-slate-600">{stat.title}</p>
                    <p className="mt-2 text-2xl font-bold text-slate-900">{stat.value}</p>
                    <p className="mt-1 text-xs text-slate-500">{stat.subtitle}</p>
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

      <div>
        <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-slate-500">
          Period report · {data?.filters.label}
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {periodCards.map((stat) => {
            const Icon = stat.icon
            return (
              <Card key={stat.title} className="border-slate-200">
                <CardContent className="flex items-center gap-4 p-5">
                  <div className="rounded-xl bg-slate-50 p-3 text-slate-700">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-sm text-slate-500">{stat.title}</p>
                    <p className="text-xl font-semibold text-slate-900">{stat.value}</p>
                  </div>
                </CardContent>
              </Card>
            )
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">User growth</CardTitle>
            <p className="text-sm text-slate-500">
              New investors & corporates ({data?.filters.bucket} buckets)
            </p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data?.charts.userGrowth || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="investors" fill="#6366f1" radius={[6, 6, 0, 0]} />
                <Bar dataKey="corporates" fill="#10b981" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Transaction trend</CardTitle>
            <p className="text-sm text-slate-500">Count and volume in selected period</p>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={data?.charts.transactions || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="label" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="count"
                  name="Count"
                  stroke="#8b5cf6"
                  strokeWidth={3}
                  dot={{ r: 3 }}
                />
                <Line
                  type="monotone"
                  dataKey="amount"
                  name="Volume"
                  stroke="#f59e0b"
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Loan applications by status</CardTitle>
            <p className="text-sm text-slate-500">Distribution for selected period</p>
          </CardHeader>
          <CardContent>
            {(data?.charts.loanStatusDistribution || []).length ? (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={data?.charts.loanStatusDistribution || []}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={95}
                    label
                  >
                    {(data?.charts.loanStatusDistribution || []).map((entry, index) => (
                      <Cell
                        key={`${entry.name}-${index}`}
                        fill={PIE_COLORS[index % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-16 text-center text-sm text-slate-500">
                No loan applications in this period.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-2">
            <CardTitle className="text-lg">Card applications by status</CardTitle>
            <p className="text-sm text-slate-500">Corporate card pipeline</p>
          </CardHeader>
          <CardContent>
            {(data?.charts.cardStatusDistribution || []).length ? (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={data?.charts.cardStatusDistribution || []}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    outerRadius={95}
                    label
                  >
                    {(data?.charts.cardStatusDistribution || []).map((entry, index) => (
                      <Cell
                        key={`${entry.name}-${index}`}
                        fill={PIE_COLORS[index % PIE_COLORS.length]}
                      />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <p className="py-16 text-center text-sm text-slate-500">
                No card applications in this period.
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle className="text-lg">Recent users in period</CardTitle>
            <p className="text-sm text-slate-500">Latest registrations matching filters</p>
          </CardHeader>
          <CardContent className="space-y-3">
            {(data?.recentUsers || []).length ? (
              data?.recentUsers.map((user) => (
                <div
                  key={String(user.id)}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3"
                >
                  <div>
                    <p className="font-medium text-slate-900">{user.name || '—'}</p>
                    <p className="text-sm text-slate-500">{user.email || user.phone || '—'}</p>
                  </div>
                  <div className="text-right">
                    <StatusBadge status={user.status || 'inactive'} />
                    <p className="mt-1 text-xs text-slate-400">
                      {formatDateTime(user.created_at)}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              <p className="py-8 text-center text-sm text-slate-500">
                No users registered in this period.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle className="text-lg">Recent activity</CardTitle>
            <p className="text-sm text-slate-500">Audit trail for selected range</p>
          </CardHeader>
          <CardContent className="space-y-3">
            {(data?.recentActivity || []).length ? (
              data?.recentActivity.map((activity) => (
                <div
                  key={String(activity.id)}
                  className="flex items-center gap-3 rounded-xl bg-slate-50 px-4 py-3"
                >
                  <div
                    className={`h-2 w-2 rounded-full ${
                      activity.status === 'success'
                        ? 'bg-green-500'
                        : activity.status === 'failed'
                          ? 'bg-red-500'
                          : 'bg-blue-500'
                    }`}
                  />
                  <div className="flex-1">
                    <p className="font-medium text-slate-900">
                      {activity.module || 'system'} · {activity.action || 'event'}
                    </p>
                    <p className="text-sm text-slate-500">
                      {activity.userRole || 'n/a'}
                      {activity.referenceType ? ` · ${activity.referenceType}` : ''}
                    </p>
                  </div>
                  <span className="text-xs text-slate-400">
                    {formatDateTime(activity.createdAt)}
                  </span>
                </div>
              ))
            ) : (
              <p className="py-8 text-center text-sm text-slate-500">
                No activity logged in this period.
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
