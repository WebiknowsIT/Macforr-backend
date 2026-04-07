"use client";

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../../components/ui/card";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import {
  TrendingUp,
  TrendingDown,
  Users,
  Building2,
  Banknote,
  CheckCircle,
} from "lucide-react";

const stats = [
  {
    title: "Corporates",
    value: "847",
    change: "+8.2%",
    trend: "up",
    icon: Building2,
    color: "text-green-600",
    bgColor: "bg-green-50",
  },
  {
    title: "Investors",
    value: "12,458",
    change: "+12.5%",
    trend: "up",
    icon: Users,
    color: "text-blue-600",
    bgColor: "bg-blue-50",
  },
  {
    title: "KYC Pending",
    value: "234",
    change: "-5.4%",
    trend: "down",
    icon: CheckCircle,
    color: "text-orange-600",
    bgColor: "bg-orange-50",
  }
];

const revenueData = [
  { month: "Jan", revenue: 240 },
  { month: "Feb", revenue: 221 },
  { month: "Mar", revenue: 229 },
  { month: "Apr", revenue: 200 },
  { month: "May", revenue: 218 },
  { month: "Jun", revenue: 250 },
];

const userGrowthData = [
  { month: "Jan", users: 400 },
  { month: "Feb", users: 300 },
  { month: "Mar", users: 200 },
  { month: "Apr", users: 278 },
  { month: "May", users: 189 },
  { month: "Jun", users: 239 },
];

const loanDistributionData = [
  { name: "Personal", value: 30 },
  { name: "Business", value: 45 },
  { name: "Mortgage", value: 15 },
  { name: "Auto", value: 10 },
];

const pieColors = ["#6366f1", "#8b5cf6", "#ec4899", "#f59e0b"];

export default function Dashboard() {
  return (
    <div className="space-y-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Card key={stat.title}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-gray-600">{stat.title}</p>
                    <p className="text-2xl font-bold text-gray-900 mt-2">
                      {stat.value}
                    </p>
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

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-xl">Revenue Trend</CardTitle>
                <p className="text-sm text-gray-500 mt-1">
                  Monthly revenue overview
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={revenueData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#fff",
                    border: "none",
                    borderRadius: "12px",
                    boxShadow: "0 10px 30px rgba(0,0,0,0.1)",
                  }}
                />
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0.1} />
                  </linearGradient>
                </defs>
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="#6366f1"
                  strokeWidth={3}
                  dot={{ fill: "#6366f1", r: 4 }}
                  activeDot={{ r: 6 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-lg">
          <CardHeader className="pb-4">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-xl">User Growth</CardTitle>
                <p className="text-sm text-gray-500 mt-1">
                  New user registrations
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={userGrowthData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
                <YAxis stroke="#94a3b8" fontSize={12} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#fff",
                    border: "none",
                    borderRadius: "12px",
                    boxShadow: "0 10px 30px rgba(0,0,0,0.1)",
                  }}
                />
                <defs>
                  <linearGradient id="colorUsers" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.8} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.2} />
                  </linearGradient>
                </defs>
                <Bar
                  dataKey="users"
                  fill="url(#colorUsers)"
                  radius={[8, 8, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Additional Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-1 gap-6">
        <Card className="border-0 shadow-lg">
          <CardHeader>
            <CardTitle className="text-xl">Recent Activity</CardTitle>
            <p className="text-sm text-gray-500">Latest system activities</p>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {[
                {
                  action: "New company approved",
                  company: "TechCorp Solutions",
                  time: "2 minutes ago",
                  type: "success",
                },
                {
                  action: "KYC verification completed",
                  company: "Global Finance Ltd",
                  time: "15 minutes ago",
                  type: "info",
                },
                {
                  action: "Loan application pending",
                  company: "Healthcare Plus",
                  time: "1 hour ago",
                  type: "warning",
                },
                {
                  action: "Compliance check failed",
                  company: "EduTech Innovations",
                  time: "2 hours ago",
                  type: "error",
                },
                {
                  action: "New user registered",
                  company: "Green Energy Co",
                  time: "3 hours ago",
                  type: "success",
                },
              ].map((activity, index) => (
                <div
                  key={index}
                  className="flex items-center gap-4 p-4 rounded-xl bg-gray-50 hover:bg-gray-100 transition-colors"
                >
                  <div
                    className={`w-2 h-2 rounded-full ${
                      activity.type === "success"
                        ? "bg-green-500"
                        : activity.type === "info"
                          ? "bg-blue-500"
                          : activity.type === "warning"
                            ? "bg-amber-500"
                            : "bg-red-500"
                    }`}
                  ></div>
                  <div className="flex-1">
                    <p className="font-medium text-gray-900">
                      {activity.action}
                    </p>
                    <p className="text-sm text-gray-500">{activity.company}</p>
                  </div>
                  <span className="text-xs text-gray-400">{activity.time}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
