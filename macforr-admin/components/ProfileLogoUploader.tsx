'use client'

import { useId, useState } from 'react'
import { Upload, X } from 'lucide-react'
import toast from 'react-hot-toast'

import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  LOAN_LOGO_ACCEPT,
  LOAN_LOGO_MAX_HEIGHT,
  LOAN_LOGO_MAX_WIDTH,
  validateLoanLogoFile,
} from '@/lib/loan-logo'
import { resolveUploadUrl } from '@/lib/resolve-upload-url'

type ProfileLogoUploaderProps = {
  label?: string
  value: string
  onChange: (url: string) => void
  disabled?: boolean
  upload: (file: File) => Promise<{ data: { path?: string; url: string } }>
  successMessage?: string
}

export function ProfileLogoUploader({
  label = 'Logo',
  value,
  onChange,
  disabled,
  upload,
  successMessage = 'Logo uploaded.',
}: ProfileLogoUploaderProps) {
  const [isUploading, setIsUploading] = useState(false)
  const inputId = useId()

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    const validationError = await validateLoanLogoFile(file)
    if (validationError) {
      toast.error(validationError.replace(/^Loan logo/, label))
      return
    }

    setIsUploading(true)
    try {
      const response = await upload(file)
      onChange(response.data.path || response.data.url)
      toast.success(successMessage)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `Unable to upload ${label.toLowerCase()}.`)
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <div className="space-y-2 md:col-span-2">
      <Label className="text-sm font-medium text-slate-700">{label}</Label>
      <p className="text-xs text-slate-500">
        JPG or PNG · max 2MB · {LOAN_LOGO_MAX_WIDTH}×{LOAN_LOGO_MAX_HEIGHT}px max
      </p>
      <div className="space-y-3">
        {value ? (
          <div className="relative inline-flex overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolveUploadUrl(value)}
              alt={label}
              className="h-28 w-auto max-w-full object-contain"
            />
            <button
              type="button"
              className="absolute right-2 top-2 rounded-full bg-white/90 p-1 text-slate-600 shadow hover:text-red-600"
              onClick={() => onChange('')}
              disabled={disabled || isUploading}
              aria-label={`Remove ${label}`}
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
            htmlFor={inputId}
            className={`inline-flex h-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 ${
              disabled || isUploading ? 'pointer-events-none opacity-50' : ''
            }`}
          >
            <Upload className="mr-2 h-4 w-4" />
            {isUploading ? 'Uploading...' : value ? 'Replace image' : 'Upload image'}
          </label>
          <input
            id={inputId}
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
