'use client'

import { useState } from 'react'
import { Eye } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import DataTable, { Column } from '@/components/DataTable'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'

// Dummy Data
const auditLogs = Array.from({ length: 20 }).map((_, i) => ({
  id: i + 1,
  action: i % 2 === 0 ? 'KYC_APPROVED' : 'KYC_REJECTED',
  module: 'KYC',
  performedBy: `Admin ${i + 1}`,
  targetUser: `User ${i + 1}`,
  status: i % 2 === 0 ? 'success' : 'failed',
  ipAddress: '192.168.1.' + i,
  createdAt: new Date().toISOString(),
  reason: i % 2 === 0 ? 'Verified successfully' : 'Invalid documents',
}))

export default function AuditLogsPage() {
  const [selectedLog, setSelectedLog] = useState<any>(null)
  const [open, setOpen] = useState(false)

  const columns: Column<any>[] = [
    {
      key: 'action',
      header: 'Action',
      render: (row) => (
        <span className="font-medium text-gray-900">{row.action}</span>
      ),
    },
    {
      key: 'module',
      header: 'Module',
    },
    {
      key: 'performedBy',
      header: 'Performed By',
    },
    {
      key: 'targetUser',
      header: 'Target',
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <StatusBadge status={row.status} />,
    },
    {
      key: 'ipAddress',
      header: 'IP',
    },
    {
      key: 'createdAt',
      header: 'Date',
      render: (row) => (
        <span className="text-sm text-gray-600">
          {new Date(row.createdAt).toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      sortable: false,
      searchable: false,
      render: (row) => (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setSelectedLog(row)
            setOpen(true)
          }}
          className="gap-1"
        >
          <Eye className="h-4 w-4" /> View
        </Button>
      ),
    },
  ]

  const stats = {
    total: auditLogs.length,
    success: auditLogs.filter((l) => l.status === 'success').length,
    failed: auditLogs.filter((l) => l.status === 'failed').length,
  }

  return (
    <div className="space-y-6">
      {/* Stats */}
      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Total Logs</p>
            <p className="mt-1 text-2xl font-semibold text-gray-900">
              {stats.total}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Success</p>
            <p className="mt-1 text-2xl font-semibold text-green-600">
              {stats.success}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Failed</p>
            <p className="mt-1 text-2xl font-semibold text-red-600">
              {stats.failed}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Table */}
      <Card>
        <CardHeader>
          <CardTitle>Audit Logs</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            data={auditLogs}
            columns={columns}
            searchPlaceholder="Search logs..."
            emptyMessage="No logs found"
          />
        </CardContent>
      </Card>

      {/* Modal */}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Audit Log Details</DialogTitle>
          </DialogHeader>

          {selectedLog && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 rounded-lg border p-4">
                <div>
                  <p className="text-sm text-gray-500">Action</p>
                  <p className="font-medium">{selectedLog.action}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Module</p>
                  <p className="font-medium">{selectedLog.module}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Performed By</p>
                  <p className="font-medium">{selectedLog.performedBy}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Target</p>
                  <p className="font-medium">{selectedLog.targetUser}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Status</p>
                  <StatusBadge status={selectedLog.status} />
                </div>
                <div>
                  <p className="text-sm text-gray-500">IP Address</p>
                  <p className="font-medium">{selectedLog.ipAddress}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-sm text-gray-500">Reason</p>
                  <p className="font-medium">{selectedLog.reason}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-sm text-gray-500">Date</p>
                  <p className="font-medium">
                    {new Date(selectedLog.createdAt).toLocaleString('en-IN')}
                  </p>
                </div>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button onClick={() => setOpen(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}