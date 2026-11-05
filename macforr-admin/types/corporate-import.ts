export type CorporateImportStatus = 'queued' | 'processing' | 'completed' | 'failed'

export type CorporateImportRowStatus = 'pending' | 'created' | 'created_no_email' | 'skipped' | 'failed'

export type CorporateImportRow = {
  id: string
  rowNumber: number
  idNumber: string | null
  status: CorporateImportRowStatus
  message: string | null
  companyName: string | null
  email: string | null
  emailSent: boolean
  corporateId: string | null
  updatedAt: string
}

export type CorporateImportBatch = {
  id: string
  fileName: string | null
  status: CorporateImportStatus
  totalRows: number
  processedRows: number
  createdCount: number
  skippedCount: number
  failedCount: number
  error: string | null
  createdAt: string
  completedAt: string | null
  rows?: CorporateImportRow[]
}

export type CorporateImportResponse = {
  success: boolean
  message?: string
  data: CorporateImportBatch
}

export type CorporateImportListResponse = {
  success: boolean
  message?: string
  data: { items: CorporateImportBatch[] }
}
