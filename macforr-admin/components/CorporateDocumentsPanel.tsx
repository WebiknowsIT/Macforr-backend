'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'

import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  deleteCorporateDocument,
  getCorporate,
  uploadCorporateDocument,
} from '@/services/admin-api/corporates'
import type { CorporateDocumentItem } from '@/types/masters'
import { resolveUploadUrl } from '@/lib/resolve-upload-url'
import { sanitizeText } from '@/lib/corporate-form'

type CorporateDocumentsPanelProps = {
  corporateId: string
  documents: CorporateDocumentItem[]
  onChanged?: () => Promise<void> | void
}

export function CorporateDocumentsPanel({
  corporateId,
  documents,
  onChanged,
}: CorporateDocumentsPanelProps) {
  const [docLabel, setDocLabel] = useState('')
  const [docFile, setDocFile] = useState<File | null>(null)
  const [isUploadingDoc, setIsUploadingDoc] = useState(false)
  const [deletingDocId, setDeletingDocId] = useState<number | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)

  async function handleUploadDocument() {
    setUploadError(null)

    if (!docFile) {
      setUploadError('Choose a PDF file to upload.')
      return
    }

    if (docFile.type !== 'application/pdf' && !docFile.name.toLowerCase().endsWith('.pdf')) {
      setUploadError('Only PDF files are allowed.')
      return
    }

    if (docFile.size > 10 * 1024 * 1024) {
      setUploadError('PDF must be 10MB or smaller.')
      return
    }

    setIsUploadingDoc(true)
    try {
      await uploadCorporateDocument(corporateId, docFile, {
        type: 'important',
        label: sanitizeText(docLabel) || undefined,
      })
      toast.success('Important document uploaded.')
      setDocFile(null)
      setDocLabel('')
      await onChanged?.()
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to upload document.'
      setUploadError(message)
      toast.error(message)
    } finally {
      setIsUploadingDoc(false)
    }
  }

  async function handleDeleteDocument(doc: CorporateDocumentItem) {
    if (!doc.editable) {
      toast.error('KYC documents cannot be edited or deleted.')
      return
    }

    setDeletingDocId(doc.id)
    try {
      await deleteCorporateDocument(corporateId, doc.id)
      toast.success('Document removed.')
      await onChanged?.()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to delete document.'
      )
    } finally {
      setDeletingDocId(null)
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-4">
        <p className="text-sm font-medium text-gray-900">Add important document</p>
        <p className="mt-1 text-xs text-gray-500">
          Upload multiple important PDFs. KYC documents are view-only and cannot be
          changed here.
        </p>
        <div className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <div className="space-y-1.5">
            <Label htmlFor={`doc-label-${corporateId}`}>Label (optional)</Label>
            <Input
              id={`doc-label-${corporateId}`}
              value={docLabel}
              onChange={(event) => setDocLabel(event.target.value)}
              placeholder="e.g. Board resolution"
              maxLength={120}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`doc-file-${corporateId}`}>PDF file</Label>
            <Input
              id={`doc-file-${corporateId}`}
              type="file"
              accept="application/pdf,.pdf"
              onChange={(event) => {
                setUploadError(null)
                setDocFile(event.target.files?.[0] || null)
              }}
            />
          </div>
          <div className="flex items-end">
            <Button
              type="button"
              onClick={() => void handleUploadDocument()}
              disabled={isUploadingDoc || !docFile}
            >
              {isUploadingDoc ? 'Uploading...' : 'Upload'}
            </Button>
          </div>
        </div>
        {uploadError ? (
          <p className="mt-3 text-sm text-red-600" role="alert">
            {uploadError}
          </p>
        ) : null}
      </div>

      {documents.length ? (
        documents.map((doc) => {
          const isKyc = doc.source === 'kyc' || doc.editable === false
          return (
            <div
              key={`${doc.source || 'corporate'}-${doc.id}`}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3"
            >
              <div>
                <p className="font-medium capitalize text-gray-900">
                  {doc.label || doc.type}
                  {isKyc ? (
                    <span className="ml-2 text-xs font-normal text-amber-700">
                      KYC (read-only)
                    </span>
                  ) : null}
                </p>
                <p className="text-xs text-gray-500">
                  {doc.document_number ||
                    (isKyc ? 'KYC document' : 'Important document')}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <StatusBadge status={doc.status} />
                {doc.file_url ? (
                  <a
                    href={resolveUploadUrl(doc.file_url)}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm text-blue-600 underline"
                  >
                    Open
                  </a>
                ) : null}
                {doc.editable ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={deletingDocId === doc.id}
                    onClick={() => void handleDeleteDocument(doc)}
                  >
                    {deletingDocId === doc.id ? 'Removing...' : 'Remove'}
                  </Button>
                ) : null}
              </div>
            </div>
          )
        })
      ) : (
        <p className="text-sm text-gray-500">No documents uploaded.</p>
      )}
    </div>
  )
}

/** Helper to refresh documents after upload from edit form. */
export async function reloadCorporateDocuments(corporateId: string) {
  const response = await getCorporate(corporateId)
  return response.data.documents || []
}
