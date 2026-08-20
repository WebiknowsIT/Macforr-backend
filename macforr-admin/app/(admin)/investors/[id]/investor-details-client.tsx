'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import {
  BadgeIndianRupee,
  FileCheck,
  Pencil,
  ShieldAlert,
  Users,
} from 'lucide-react'
import toast from 'react-hot-toast'

import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { PageLoader } from '@/components/ui/page-loader'
import { getInvestor, type AdminInvestor } from '@/services/admin-api/investors'
import { resolveUploadUrl } from '@/lib/resolve-upload-url'

function formatDate(value?: string | null) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export default function InvestorDetailsClient() {
  const params = useParams<{ id: string }>()
  const investorId = params.id
  const [investor, setInvestor] = useState<AdminInvestor | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [notFoundError, setNotFoundError] = useState(false)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setIsLoading(true)
      try {
        const response = await getInvestor(investorId)
        if (!cancelled) setInvestor(response.data)
      } catch (error) {
        if (!cancelled) {
          const message = error instanceof Error ? error.message : 'Unable to load investor.'
          if (message.toLowerCase().includes('not found')) {
            setNotFoundError(true)
          } else {
            toast.error(message)
          }
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [investorId])

  if (notFoundError) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-lg font-medium text-slate-900">Investor not found</p>
        <Button asChild className="mt-4" variant="outline">
          <Link href="/investors">Back to investors</Link>
        </Button>
      </div>
    )
  }

  if (isLoading || !investor) {
    return <PageLoader label="Loading investor..." />
  }

  const displayName =
    investor.name ||
    [investor.first_name, investor.middle_name, investor.last_name].filter(Boolean).join(' ') ||
    `Investor #${investor.id}`
  const status = investor.investor_status || investor.status || 'pending'

  return (
    <div className="space-y-6">
      <div className="rounded-3xl bg-gradient-to-r from-slate-950 via-slate-900 to-emerald-900 px-6 py-7 text-white shadow-xl">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              {investor.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={resolveUploadUrl(investor.logo_url)}
                  alt={`${displayName} logo`}
                  className="h-14 w-14 rounded-2xl border border-white/20 bg-white object-cover"
                />
              ) : null}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-3xl font-semibold tracking-tight">{displayName}</h1>
                  <StatusBadge
                    status={status}
                    className="border-white/20 bg-white/10 text-white"
                  />
                </div>
                <p className="text-sm text-slate-300">
                  {investor.email || '—'} · {investor.phone || '—'}
                </p>
              </div>
            </div>
          </div>
          <Button
            asChild
            variant="outline"
            className="border-white/20 bg-white/10 text-white hover:bg-white/20"
          >
            <Link href={`/investors/${investor.id}/edit`}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit logo
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-50 p-2">
                <Users className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Investor ID</p>
                <p className="text-sm font-semibold text-gray-900">{investor.id}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-emerald-50 p-2">
                <FileCheck className="h-5 w-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">KYC</p>
                <StatusBadge status={investor.kyc_status || 'pending'} />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-amber-50 p-2">
                <ShieldAlert className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Risk profile</p>
                <p className="text-sm font-semibold text-gray-900">
                  {investor.risk_profile || '—'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-violet-50 p-2">
                <BadgeIndianRupee className="h-5 w-5 text-violet-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Joined</p>
                <p className="text-sm font-semibold text-gray-900">
                  {formatDate(investor.created_at)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profile</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div>
            <p className="text-sm text-gray-500">PAN</p>
            <p className="font-medium">{investor.pan || '—'}</p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Status</p>
            <StatusBadge status={status} />
          </div>
          <div>
            <p className="text-sm text-gray-500">Email verified</p>
            <p className="font-medium">
              {(investor as AdminInvestor & { is_email_verified?: boolean }).is_email_verified
                ? 'Yes'
                : 'No'}
            </p>
          </div>
          <div>
            <p className="text-sm text-gray-500">Phone verified</p>
            <p className="font-medium">
              {(investor as AdminInvestor & { is_phone_verified?: boolean }).is_phone_verified
                ? 'Yes'
                : 'No'}
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
