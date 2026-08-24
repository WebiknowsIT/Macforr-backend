'use client'

import Link from 'next/link'
import { useEffect, useState, type ReactNode } from 'react'
import { useParams } from 'next/navigation'
import { ArrowLeft, Building2, Pencil } from 'lucide-react'
import toast from 'react-hot-toast'

import { CorporateDocumentsPanel } from '@/components/CorporateDocumentsPanel'
import CorporateReelsSection from '@/components/CorporateReelsSection'
import { StatusBadge } from '@/components/StatusBadge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { PageLoader } from '@/components/ui/page-loader'
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { getCorporate } from '@/services/admin-api/corporates'
import type { AdminCorporate } from '@/types/masters'
import { resolveUploadUrl } from '@/lib/resolve-upload-url'
import { formatHoldingMetaEntries } from '@/lib/corporate-form'

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatMoney(value?: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Number(value || 0))
}

function Field({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div>
      <p className="text-sm font-medium text-gray-500">{label}</p>
      <div className="mt-1 text-sm text-gray-900">{value || '—'}</div>
    </div>
  )
}

export default function CorporateDetailsPage() {
  const params = useParams<{ id: string }>()
  const [corporate, setCorporate] = useState<AdminCorporate | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)

  async function reloadCorporate() {
    const response = await getCorporate(params.id)
    setCorporate(response.data)
  }

  useEffect(() => {
    async function loadCorporate() {
      setIsLoading(true)
      setLoadError(null)
      try {
        const response = await getCorporate(params.id)
        setCorporate(response.data)
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Unable to load corporate.'
        setLoadError(message)
        toast.error(message)
      } finally {
        setIsLoading(false)
      }
    }

    if (params.id) {
      void loadCorporate()
    }
  }, [params.id])

  if (isLoading) {
    return <PageLoader label="Loading corporate..." />
  }

  if (loadError || !corporate) {
    return (
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-8 text-center">
        <p className="text-lg font-medium text-slate-900">
          {loadError || 'Corporate not found'}
        </p>
        <Button asChild variant="outline">
          <Link href="/corporates">Back to corporates</Link>
        </Button>
      </div>
    )
  }

  const status = corporate.corporate_status || corporate.status
  const coverageText = corporate.coverages?.length
    ? corporate.coverages.map((item) => item.name).join(', ')
    : '—'
  const holdings = corporate.holdings || []
  const documents = corporate.documents || []
  const portfolio = corporate.portfolio

  return (
    <div className="space-y-6">
      <Button type="button" variant="ghost" size="sm" asChild className="-ml-2">
        <Link href="/corporates">
          <ArrowLeft className="mr-1 h-4 w-4" />
          All corporates
        </Link>
      </Button>

      <div
        className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-950 via-slate-900 to-sky-900 px-6 py-7 text-white shadow-xl"
        style={
          corporate.cover_image
            ? {
                backgroundImage: `linear-gradient(90deg, rgba(2,6,23,0.88), rgba(12,74,110,0.72)), url(${resolveUploadUrl(corporate.cover_image)})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }
            : undefined
        }
      >
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-4">
              {corporate.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={resolveUploadUrl(corporate.logo_url)}
                  alt={`${corporate.company_name} logo`}
                  className="h-14 w-14 rounded-2xl border border-white/20 bg-white object-cover"
                />
              ) : (
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-white/10">
                  <Building2 className="h-6 w-6 text-white/80" />
                </div>
              )}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-3xl font-semibold tracking-tight">
                    {corporate.company_name}
                  </h1>
                  <StatusBadge
                    status={status}
                    className="border-white/20 bg-white/10 text-white"
                  />
                  {corporate.is_profile_verified ? (
                    <span className="rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs font-medium text-emerald-100">
                      Verified
                    </span>
                  ) : null}
                </div>
                <p className="max-w-3xl text-sm text-slate-300">
                  {corporate.tagline ||
                    corporate.bio ||
                    'Corporate profile with industry classification, coverage markets, and account details.'}
                </p>
                {corporate.boost_enabled && corporate.boost_message ? (
                  <div className="mt-2 max-w-xl rounded-xl bg-emerald-500/90 px-4 py-2 text-sm font-medium text-white">
                    {corporate.boost_message}
                  </div>
                ) : null}
              </div>
            </div>
          </div>
          <Button asChild variant="secondary" className="self-start">
            <Link href={`/corporates/${corporate.id}/edit`}>
              <Pencil className="mr-2 h-4 w-4" />
              Edit
            </Link>
          </Button>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="rounded-lg bg-blue-50 p-2">
                <Building2 className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-sm text-gray-600">Registration</p>
                <p className="text-sm font-semibold text-gray-900">
                  {corporate.registration_number || '—'}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Portfolio value</p>
            <p className="mt-1 text-sm font-semibold text-gray-900">
              {formatMoney(portfolio?.current_value)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Total invested</p>
            <p className="mt-1 text-sm font-semibold text-gray-900">
              {formatMoney(portfolio?.total_invested)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Created On</p>
            <p className="mt-1 text-sm font-semibold text-gray-900">
              {formatDate(corporate.created_at)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="personal" className="space-y-4">
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 bg-transparent p-0">
          <TabsTrigger
            value="personal"
            className="rounded-lg px-3 py-2 text-slate-700 data-[state=active]:bg-slate-950 data-[state=active]:!text-white data-[state=active]:shadow-sm"
          >
            Personal info
          </TabsTrigger>
          <TabsTrigger
            value="company"
            className="rounded-lg px-3 py-2 text-slate-700 data-[state=active]:bg-slate-950 data-[state=active]:!text-white data-[state=active]:shadow-sm"
          >
            Company detail
          </TabsTrigger>
          <TabsTrigger
            value="portfolio"
            className="rounded-lg px-3 py-2 text-slate-700 data-[state=active]:bg-slate-950 data-[state=active]:!text-white data-[state=active]:shadow-sm"
          >
            Manage Portfolio
          </TabsTrigger>
          <TabsTrigger
            value="assets"
            className="rounded-lg px-3 py-2 text-slate-700 data-[state=active]:bg-slate-950 data-[state=active]:!text-white data-[state=active]:shadow-sm"
          >
            Corporate Assets
          </TabsTrigger>
          <TabsTrigger
            value="documents"
            className="rounded-lg px-3 py-2 text-slate-700 data-[state=active]:bg-slate-950 data-[state=active]:!text-white data-[state=active]:shadow-sm"
          >
            Documents
          </TabsTrigger>
          <TabsTrigger
            value="reels"
            className="rounded-lg px-3 py-2 text-slate-700 data-[state=active]:bg-slate-950 data-[state=active]:!text-white data-[state=active]:shadow-sm"
          >
            Reels
          </TabsTrigger>
        </TabsList>

        <TabsContent value="personal">
          <Card>
            <CardHeader>
              <CardTitle>Personal info</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Contact name" value={corporate.contact_name} />
              <Field label="Work location" value={corporate.work_location} />
              <Field label="Email" value={corporate.email} />
              <Field label="Phone" value={corporate.phone} />
              <Field label="LinkedIn" value={corporate.linkedin} />
              <Field
                label="Intro video"
                value={
                  corporate.intro_video_url ? (
                    <a
                      href={corporate.intro_video_url}
                      target="_blank"
                      rel="noreferrer"
                      className="text-blue-600 underline"
                    >
                      Open video
                    </a>
                  ) : (
                    '—'
                  )
                }
              />
              <div className="sm:col-span-2">
                <Field label="Bio" value={corporate.bio} />
              </div>
              <Field
                label="Profile verified"
                value={corporate.is_profile_verified ? 'Yes' : 'No'}
              />
              <Field
                label="Boost"
                value={
                  corporate.boost_enabled
                    ? `${corporate.boost_discount_percent ?? 0}% — ${corporate.boost_message || 'Enabled'}`
                    : 'Off'
                }
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="company">
          <Card>
            <CardHeader>
              <CardTitle>Company detail</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Company Name" value={corporate.company_name} />
                <Field label="Tagline" value={corporate.tagline} />
                <Field label="Website" value={corporate.website} />
                <Field label="Established" value={corporate.established} />
                <Field
                  label="Industry Category"
                  value={corporate.category_name || corporate.industry_name}
                />
                <Field
                  label="Sub Industry Category"
                  value={corporate.subcategory_name || corporate.sub_category_name}
                />
                <Field label="Business Type" value={corporate.business_type_name} />
                <Field label="Coverage" value={coverageText} />
                <Field label="Status" value={<StatusBadge status={status} />} />
                <Field
                  label="KYC Status"
                  value={<StatusBadge status={corporate.kyc_status} />}
                />
                <Field label="Company type" value={corporate.company_type} />
              </div>
              <Separator />
              <Field label="Description" value={corporate.description} />
              <Field label="Head Office" value={corporate.head_office} />
              <Field label="Address" value={corporate.address} />
              {(corporate.logo_url || corporate.map_image) && (
                <div className="grid gap-4 sm:grid-cols-2">
                  {corporate.logo_url ? (
                    <div>
                      <p className="text-sm font-medium text-gray-500">Logo</p>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={resolveUploadUrl(corporate.logo_url)}
                        alt="Logo"
                        className="mt-2 h-20 w-20 rounded-xl border object-contain bg-slate-50"
                      />
                    </div>
                  ) : null}
                  {corporate.map_image ? (
                    <div>
                      <p className="text-sm font-medium text-gray-500">Map</p>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={resolveUploadUrl(corporate.map_image)}
                        alt="Map"
                        className="mt-2 h-28 w-full max-w-sm rounded-xl border object-cover bg-slate-50"
                      />
                    </div>
                  ) : null}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="portfolio">
          <Card>
            <CardHeader>
              <CardTitle>Manage Portfolio</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field
                  label="Current value"
                  value={formatMoney(portfolio?.current_value)}
                />
                <Field
                  label="Total invested"
                  value={formatMoney(portfolio?.total_invested)}
                />
                <Field
                  label="Change"
                  value={`${Number(portfolio?.change_percent || 0).toFixed(1)}%`}
                />
              </div>
              <div className="divide-y rounded-xl border">
                {holdings.length ? (
                  holdings.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                    >
                      <div>
                        <p className="font-medium text-gray-900">{item.name}</p>
                        <p className="text-xs uppercase text-gray-500">{item.type}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-semibold">
                          {formatMoney(item.current_value)}
                        </p>
                        <p className="text-xs text-emerald-600">
                          {Number(item.change_percent || 0).toFixed(1)}%
                        </p>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="px-4 py-6 text-sm text-gray-500">No holdings yet.</p>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="assets">
          <Card>
            <CardHeader>
              <CardTitle>Corporate Assets</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {holdings.length ? (
                holdings.map((item) => {
                  const metaEntries = formatHoldingMetaEntries(item.meta)
                  return (
                  <div key={`asset-${item.id}`} className="rounded-xl border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-gray-900">{item.name}</p>
                        <p className="text-xs uppercase text-gray-500">{item.type}</p>
                      </div>
                      <StatusBadge status={item.status || 'active'} />
                    </div>
                    <div className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
                      <Field
                        label="Invested"
                        value={formatMoney(item.invested_amount)}
                      />
                      <Field
                        label="Current"
                        value={formatMoney(item.current_value)}
                      />
                      <Field
                        label="Change"
                        value={`${Number(item.change_percent || 0).toFixed(1)}%`}
                      />
                    </div>
                    {metaEntries.length ? (
                      <div className="mt-3 grid gap-3 border-t border-slate-100 pt-3 text-sm sm:grid-cols-3">
                        {metaEntries.map((entry) => (
                          <Field
                            key={`${item.id}-${entry.label}`}
                            label={entry.label}
                            value={entry.value}
                          />
                        ))}
                      </div>
                    ) : null}
                  </div>
                  )
                })
              ) : (
                <p className="text-sm text-gray-500">No corporate assets yet.</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents">
          <Card>
            <CardHeader>
              <CardTitle>Documents</CardTitle>
            </CardHeader>
            <CardContent>
              <CorporateDocumentsPanel
                corporateId={String(corporate.id)}
                documents={documents}
                onChanged={reloadCorporate}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="reels">
          <CorporateReelsSection corporateId={String(corporate.id)} />
        </TabsContent>
      </Tabs>
    </div>
  )
}
