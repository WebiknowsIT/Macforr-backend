'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import toast from 'react-hot-toast'

import { ProfileLogoUploader } from '@/components/ProfileLogoUploader'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { PageLoader } from '@/components/ui/page-loader'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  getInvestor,
  updateInvestor,
  uploadInvestorLogo,
  type AdminInvestor,
} from '@/services/admin-api/investors'
import { resolveUploadUrl } from '@/lib/resolve-upload-url'

type InvestorEditFormProps = {
  investorId: string
}

export default function InvestorEditForm({ investorId }: InvestorEditFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [investor, setInvestor] = useState<AdminInvestor | null>(null)
  const [logoUrl, setLogoUrl] = useState('')
  const [status, setStatus] = useState<'active' | 'inactive' | 'blocked' | 'pending'>('active')

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoading(true)
      try {
        const response = await getInvestor(investorId)
        if (cancelled) return
        const data = response.data
        setInvestor(data)
        setLogoUrl(data.logo_url || '')
        const nextStatus = (data.investor_status || data.status || 'active') as
          | 'active'
          | 'inactive'
          | 'blocked'
          | 'pending'
        setStatus(nextStatus)
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Unable to load investor.')
        router.push('/investors')
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [investorId, router])

  async function handleSave() {
    setIsSaving(true)
    try {
      await updateInvestor(investorId, {
        logoUrl: logoUrl || null,
        status,
      })
      toast.success('Investor updated successfully.')
      router.push(`/investors/${investorId}`)
      router.refresh()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to update investor.')
    } finally {
      setIsSaving(false)
    }
  }

  if (isLoading || !investor) {
    return <PageLoader label="Loading investor..." />
  }

  const displayName =
    investor.name ||
    [investor.first_name, investor.middle_name, investor.last_name].filter(Boolean).join(' ') ||
    `Investor #${investor.id}`

  return (
    <Card>
      <CardHeader>
        <CardTitle>Edit investor — {displayName}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex items-center gap-4">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={resolveUploadUrl(logoUrl)}
              alt={`${displayName} logo`}
              className="h-16 w-16 rounded-2xl border border-slate-200 object-cover bg-slate-50"
            />
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50 text-xs text-slate-400">
              No logo
            </div>
          )}
          <div>
            <p className="font-medium text-slate-900">{displayName}</p>
            <p className="text-sm text-slate-500">{investor.email || '—'}</p>
          </div>
        </div>

        <ProfileLogoUploader
          label="Investor logo"
          value={logoUrl}
          onChange={setLogoUrl}
          upload={uploadInvestorLogo}
          successMessage="Investor logo uploaded."
          disabled={isSaving}
        />

        <div className="max-w-xs space-y-2">
          <Label>Status</Label>
          <Select
            value={status}
            onValueChange={(value) =>
              setStatus(value as 'active' | 'inactive' | 'blocked' | 'pending')
            }
            disabled={isSaving}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="blocked">Blocked</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </CardContent>
      <CardFooter className="justify-end gap-3">
        <Button type="button" variant="outline" asChild disabled={isSaving}>
          <Link href={`/investors/${investorId}`}>Cancel</Link>
        </Button>
        <Button type="button" onClick={() => void handleSave()} disabled={isSaving}>
          {isSaving ? 'Saving...' : 'Save changes'}
        </Button>
      </CardFooter>
    </Card>
  )
}
