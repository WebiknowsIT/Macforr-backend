'use client'

import { useState } from 'react'
import { Upload, X } from 'lucide-react'
import toast from 'react-hot-toast'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { uploadLoanLogo } from '@/services/admin-api/loans'
import {
  LOAN_LOGO_ACCEPT,
  LOAN_LOGO_MAX_HEIGHT,
  LOAN_LOGO_MAX_WIDTH,
  validateLoanLogoFile,
} from '@/lib/loan-logo'
import { resolveUploadUrl } from '@/lib/resolve-upload-url'

type LoanLogoUploaderProps = {
  value: string
  onChange: (url: string) => void
  disabled?: boolean
}

export function LoanLogoUploader({ value, onChange, disabled }: LoanLogoUploaderProps) {
  const [isUploading, setIsUploading] = useState(false)

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const validationError = await validateLoanLogoFile(file)
    if (validationError) {
      toast.error(validationError)
      return
    }

    setIsUploading(true)
    try {
      const response = await uploadLoanLogo(file)
      onChange(response.data.path || response.data.url)
      toast.success('Loan logo uploaded.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to upload loan logo.')
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <div className="space-y-2 md:col-span-2">
      <Label className="text-sm font-medium text-slate-700">Loan logo / image</Label>
      <p className="text-xs text-slate-500">
        JPG or PNG · max 2MB · {LOAN_LOGO_MAX_WIDTH}×{LOAN_LOGO_MAX_HEIGHT}px max
      </p>
      <div className="space-y-3">
        {value ? (
          <div className="relative inline-flex overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolveUploadUrl(value)}
              alt="Loan logo"
              className="h-28 w-auto max-w-full object-contain"
            />
            <button
              type="button"
              className="absolute right-2 top-2 rounded-full bg-white/90 p-1 text-slate-600 shadow hover:text-red-600"
              onClick={() => onChange('')}
              disabled={disabled || isUploading}
              aria-label="Remove loan logo"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-400">
            No logo uploaded
          </div>
        )}

        <div className="flex items-center gap-3">
          <label
            htmlFor="loan-logo-upload"
            className={`inline-flex h-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 ${
              disabled || isUploading ? 'pointer-events-none opacity-50' : ''
            }`}
          >
            <Upload className="mr-2 h-4 w-4" />
            {isUploading ? 'Uploading...' : value ? 'Replace image' : 'Upload image'}
          </label>
          <input
            id="loan-logo-upload"
            type="file"
            accept={LOAN_LOGO_ACCEPT}
            className="sr-only"
            disabled={disabled || isUploading}
            onChange={(event) => void handleFileChange(event)}
          />
          {value ? (
            <Button
              type="button"
              variant="outline"
              disabled={disabled || isUploading}
              onClick={() => onChange('')}
            >
              Remove
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
