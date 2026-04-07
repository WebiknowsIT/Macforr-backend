'use client'

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from "recharts";
import { TrendingUp, Users, DollarSign, Activity } from "lucide-react";

const monthlyRevenue = [
  { month: "Jan", revenue: 45000, loans: 120, users: 340 },
  { month: "Feb", revenue: 52000, loans: 145, users: 380 },
  { month: "Mar", revenue: 48000, loans: 132, users: 420 },
  { month: "Apr", revenue: 61000, loans: 168, users: 465 },
  { month: "May", revenue: 55000, loans: 152, users: 490 },
  { month: "Jun", revenue: 67000, loans: 185, users: 525 },
];

const userGrowth = [
  { month: "Jan", new: 120, active: 850, inactive: 150 },
  { month: "Feb", new: 150, active: 920, inactive: 130 },
  { month: "Mar", new: 180, active: 1050, inactive: 120 },
  { month: "Apr", new: 200, active: 1180, inactive: 110 },
  { month: "May", new: 220, active: 1320, inactive: 100 },
  { month: "Jun", new: 250, active: 1490, inactive: 90 },
];

const loanDistribution = [
  { category: "Personal", amount: 25000, count: 85 },
  { category: "Business", amount: 45000, count: 62 },
  { category: "Education", amount: 18000, count: 48 },
  { category: "Home", amount: 65000, count: 35 },
  { category: "Vehicle", amount: 22000, count: 55 },
];

const stats = [
  {
    title: "Total Revenue",
    value: "₹3.28M",
    change: "+18.2%",
    icon: DollarSign,
    color: "text-green-600",
    bgColor: "bg-green-50",
  },
  {
    title: "Active Users",
    value: "1,490",
    change: "+12.8%",
    icon: Users,
    color: "text-blue-600",
    bgColor: "bg-blue-50",
  },
  {
    title: "Total Loans",
    value: "902",
    change: "+15.4%",
    icon: Activity,
    color: "text-purple-600",
    bgColor: "bg-purple-50",
  },
  {
    title: "Growth Rate",
    value: "24.5%",
    change: "+3.2%",
    icon: TrendingUp,
    color: "text-orange-600",
    bgColor: "bg-orange-50",
  },
];

export default function AnalyticsDashboard() {
  return (
    <div className="space-y-6">

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.title}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-gray-600">{stat.title}</p>
                    <p className="text-2xl font-bold text-gray-900 mt-2">{stat.value}</p>
                    {/* <p className="text-sm text-green-600 mt-2">{stat.change} from last month</p> */}
                  </div>
                  <div className={`${stat.bgColor} p-3 rounded-lg`}>
                    <Icon className={`w-6 h-6 ${stat.color}`} />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Revenue & Loans Chart */}
      <Card>
        <CardHeader>
          <CardTitle>Revenue & Loans Trend</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={350}>
            <AreaChart data={monthlyRevenue}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="month" />
              <YAxis yAxisId="left" />
              <YAxis yAxisId="right" orientation="right" />
              <Tooltip />
              <Legend />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="revenue"
                fill="#3b82f6"
                stroke="#3b82f6"
                fillOpacity={0.6}
                name="Revenue (₹)"
              />
              <Area
                yAxisId="right"
                type="monotone"
                dataKey="loans"
                fill="#10b981"
                stroke="#10b981"
                fillOpacity={0.6}
                name="Loans Count"
              />
            </AreaChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* User Growth */}
        <Card>
          <CardHeader>
            <CardTitle>User Growth Analytics</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={userGrowth}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" />
                <YAxis />
                <Tooltip />
                <Legend />
                <Line type="monotone" dataKey="new" stroke="#3b82f6" strokeWidth={2} name="New Users" />
                <Line type="monotone" dataKey="active" stroke="#10b981" strokeWidth={2} name="Active Users" />
                <Line type="monotone" dataKey="inactive" stroke="#ef4444" strokeWidth={2} name="Inactive Users" />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Loan Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Loan Distribution by Category</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={loanDistribution}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="category" />
                <YAxis yAxisId="left" orientation="left" />
                <YAxis yAxisId="right" orientation="right" />
                <Tooltip />
                <Legend />
                <Bar yAxisId="left" dataKey="amount" fill="#8b5cf6" name="Amount (₹)" />
                <Bar yAxisId="right" dataKey="count" fill="#f59e0b" name="Count" />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
      
    </div>
  );
}
