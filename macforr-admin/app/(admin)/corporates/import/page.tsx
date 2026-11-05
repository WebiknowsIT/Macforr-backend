'use client'

import Link from 'next/link'
import { useCallback, useEffect, useRef, useState } from 'react'
import toast from 'react-hot-toast'

import DataTable, { Column } from '@/components/DataTable'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  getCorporateImport,
  listCorporateImports,
  startCorporateImport,
} from '@/services/admin-api/corporate-import'
import type {
  CorporateImportBatch,
  CorporateImportRow,
  CorporateImportRowStatus,
} from '@/types/corporate-import'

const ROW_STATUS: Record<CorporateImportRowStatus, { label: string; className: string }> = {
  pending: { label: 'Pending', className: 'bg-slate-100 text-slate-600' },
  created: { label: 'Created', className: 'bg-emerald-50 text-emerald-700' },
  created_no_email: { label: 'Created, no email', className: 'bg-amber-50 text-amber-700' },
  skipped: { label: 'Skipped', className: 'bg-blue-50 text-blue-700' },
  failed: { label: 'Failed', className: 'bg-red-50 text-red-700' },
}

const POLL_MS = 3000

function isRunning(batch: CorporateImportBatch | null) {
  return batch?.status === 'queued' || batch?.status === 'processing'
}

function csvCell(value: unknown) {
  const text = String(value ?? '')
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function downloadResults(batch: CorporateImportBatch) {
  const header = ['Row', 'GST / CIN', 'Status', 'Company', 'Email', 'Email sent', 'Message']
  const lines = (batch.rows || []).map((row) =>
    [
      row.rowNumber,
      row.idNumber,
      ROW_STATUS[row.status]?.label || row.status,
      row.companyName,
      row.email,
      row.emailSent ? 'Yes' : 'No',
      row.message,
    ]
      .map(csvCell)
      .join(',')
  )
  const blob = new Blob([[header.join(','), ...lines].join('\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `corporate-import-${batch.id}-results.csv`
  link.click()
  URL.revokeObjectURL(url)
}

export default function CorporateImportPage() {
  const [file, setFile] = useState<File | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [batch, setBatch] = useState<CorporateImportBatch | null>(null)
  const [history, setHistory] = useState<CorporateImportBatch[]>([])
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const loadHistory = useCallback(async () => {
    try {
      const response = await listCorporateImports()
      setHistory(response.data.items)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to fetch imports.')
    }
  }, [])

  const loadBatch = useCallback(async (id: string) => {
    try {
      const response = await getCorporateImport(id)
      setBatch(response.data)
      return response.data
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to fetch the import.')
      return null
    }
  }, [])

  useEffect(() => {
    void loadHistory()
  }, [loadHistory])

  useEffect(() => {
    if (!batch || !isRunning(batch)) return
    const timer = setTimeout(async () => {
      const next = await loadBatch(batch.id)
      if (next && !isRunning(next)) {
        void loadHistory()
        toast.success(`Import finished: ${next.createdCount} created, ${next.skippedCount} skipped, ${next.failedCount} failed`)
      }
    }, POLL_MS)
    return () => clearTimeout(timer)
  }, [batch, loadBatch, loadHistory])

  const handleUpload = async () => {
    if (!file) {
      toast.error('Choose an Excel (.xlsx) or CSV file first')
      return
    }
    setIsUploading(true)
    try {
      const response = await startCorporateImport(file)
      setBatch(response.data)
      setFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      toast.success(response.message || 'Import started')
      void loadHistory()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to start the import.')
    } finally {
      setIsUploading(false)
    }
  }

  const progressPercent = batch?.totalRows
    ? Math.round((batch.processedRows / batch.totalRows) * 100)
    : 0

  const rowColumns: Column<CorporateImportRow>[] = [
    { key: 'rowNumber', header: 'Row', render: (row) => row.rowNumber },
    {
      key: 'idNumber',
      header: 'GST / CIN',
      render: (row) => <span className="font-mono text-sm">{row.idNumber}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => {
        const status = ROW_STATUS[row.status] || ROW_STATUS.pending
        return (
          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${status.className}`}>
            {status.label}
          </span>
        )
      },
    },
    {
      key: 'companyName',
      header: 'Company',
      render: (row) =>
        row.corporateId ? (
          <Link href={`/corporates/${row.corporateId}`} className="text-sm text-blue-700 hover:underline">
            {row.companyName}
          </Link>
        ) : (
          <span className="text-sm text-slate-700">{row.companyName || '-'}</span>
        ),
    },
    {
      key: 'email',
      header: 'Email',
      render: (row) => (
        <div>
          <p className="text-sm text-slate-700">{row.email || '-'}</p>
          {row.email ? (
            <p className="text-xs text-slate-500">{row.emailSent ? 'Login details sent' : 'Not sent'}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'message',
      header: 'Details',
      render: (row) => <span className="text-sm text-slate-600">{row.message || '-'}</span>,
    },
  ]

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Bulk import corporates</h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500">
            Upload an Excel file with one GST number per row. Each company is looked up, registered with a temporary
            M-PIN, and emailed its login details when the company record has an email.
          </p>
        </div>
        <Link href="/corporates" className="text-sm text-slate-600 hover:underline">
          Back to corporates
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Upload file</CardTitle>
          <CardDescription>
            Excel (.xlsx) or CSV, up to 1,000 rows. First column: GST (a CIN also works).
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-3">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(event) => setFile(event.target.files?.[0] || null)}
            className="block text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-4 file:py-2 file:text-sm file:font-medium hover:file:bg-slate-200"
          />
          <Button type="button" onClick={handleUpload} disabled={isUploading || !file}>
            {isUploading ? 'Uploading...' : 'Start import'}
          </Button>
          <a href="/api/admin/corporates/import/template" className="text-sm text-blue-700 hover:underline">
            Download template
          </a>
        </CardContent>
      </Card>

      {batch ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>
                  Import #{batch.id}
                  {batch.fileName ? ` — ${batch.fileName}` : ''}
                </CardTitle>
                <CardDescription>
                  {isRunning(batch)
                    ? `Processing ${batch.processedRows} of ${batch.totalRows}...`
                    : batch.status === 'failed'
                      ? `Stopped: ${batch.error || 'unexpected error'}`
                      : `Finished ${batch.completedAt ? new Date(batch.completedAt).toLocaleString('en-IN') : ''}`}
                </CardDescription>
              </div>
              <Button type="button" variant="outline" onClick={() => downloadResults(batch)} disabled={!batch.rows?.length}>
                Download results
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-5">
            <div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div className="h-full rounded-full bg-slate-900 transition-all" style={{ width: `${progressPercent}%` }} />
              </div>
              <div className="mt-3 flex flex-wrap gap-4 text-sm text-slate-600">
                <span>Total: {batch.totalRows}</span>
                <span className="text-emerald-700">Created: {batch.createdCount}</span>
                <span className="text-blue-700">Skipped: {batch.skippedCount}</span>
                <span className="text-red-700">Failed: {batch.failedCount}</span>
              </div>
            </div>
            <DataTable
              data={batch.rows || []}
              columns={rowColumns}
              emptyMessage="No rows in this import."
            />
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Recent imports</CardTitle>
        </CardHeader>
        <CardContent>
          {history.length ? (
            <div className="divide-y divide-slate-100">
              {history.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => void loadBatch(item.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 py-3 text-left hover:bg-slate-50"
                >
                  <span className="text-sm font-medium text-slate-900">
                    #{item.id} {item.fileName || ''}
                  </span>
                  <span className="text-xs text-slate-500">
                    {item.status} · {item.createdCount} created · {item.skippedCount} skipped · {item.failedCount} failed ·{' '}
                    {new Date(item.createdAt).toLocaleString('en-IN')}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No imports yet.</p>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
