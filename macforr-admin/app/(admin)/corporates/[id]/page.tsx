'use client'

import Link from 'next/link'
import { useEffect, useState, type ReactNode } from 'react'
import { useParams, useRouter } from 'next/navigation'
import { Building2, Pencil } from 'lucide-react'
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
import { Separator } from '@/components/ui/separator'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  deleteCorporateDocument,
  getCorporate,
  uploadCorporateDocument,
} from '@/services/admin-api/corporates'
import type { AdminCorporate, CorporateDocumentItem } from '@/types/masters'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { resolveUploadUrl } from '@/lib/resolve-upload-url'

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
  const router = useRouter()
  const [corporate, setCorporate] = useState<AdminCorporate | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [docLabel, setDocLabel] = useState('')
  const [docFile, setDocFile] = useState<File | null>(null)
  const [isUploadingDoc, setIsUploadingDoc] = useState(false)
  const [deletingDocId, setDeletingDocId] = useState<number | null>(null)

  async function reloadCorporate() {
    const response = await getCorporate(params.id)
    setCorporate(response.data)
  }

  useEffect(() => {
    async function loadCorporate() {
      setIsLoading(true)
      try {
        const response = await getCorporate(params.id)
        setCorporate(response.data)
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Unable to load corporate.'
        )
        router.push('/corporates')
      } finally {
        setIsLoading(false)
      }
    }

    if (params.id) {
      void loadCorporate()
    }
  }, [params.id, router])

  async function handleUploadDocument() {
    if (!docFile) {
      toast.error('Choose a PDF file to upload.')
      return
    }

    setIsUploadingDoc(true)
    try {
      await uploadCorporateDocument(params.id, docFile, {
        type: 'important',
        label: docLabel.trim() || undefined,
      })
      toast.success('Important document uploaded.')
      setDocFile(null)
      setDocLabel('')
      await reloadCorporate()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to upload document.'
      )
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
      await deleteCorporateDocument(params.id, doc.id)
      toast.success('Document removed.')
      await reloadCorporate()
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to delete document.'
      )
    } finally {
      setDeletingDocId(null)
    }
  }

  if (isLoading || !corporate) {
    return <PageLoader label="Loading corporate..." />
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
              ) : null}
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
        <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
          <TabsTrigger value="personal">Personal info</TabsTrigger>
          <TabsTrigger value="company">Company detail</TabsTrigger>
          <TabsTrigger value="portfolio">Manage Portfolio</TabsTrigger>
          <TabsTrigger value="assets">Corporate Assets</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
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
                <Field label="Industry" value={corporate.industry_name} />
                <Field label="Sub Category" value={corporate.sub_category_name} />
                <Field label="Business Type" value={corporate.business_type_name} />
                <Field label="Coverage" value={coverageText} />
                <Field label="Status" value={<StatusBadge status={status} />} />
                <Field
                  label="KYC Status"
                  value={<StatusBadge status={corporate.kyc_status} />}
                />
              </div>
              <Separator />
              <Field label="Description" value={corporate.description} />
              <Field label="Head Office" value={corporate.head_office} />
              <Field label="Address" value={corporate.address} />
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
                holdings.map((item) => (
                  <div key={`asset-${item.id}`} className="rounded-xl border p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-semibold text-gray-900">{item.name}</p>
                        <p className="text-xs uppercase text-gray-500">{item.type}</p>
                      </div>
                      <StatusBadge status={item.status || 'active'} />
                    </div>
                    <div className="mt-3 grid gap-3 sm:grid-cols-3 text-sm">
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
                    {item.meta ? (
                      <pre className="mt-3 overflow-auto rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                        {JSON.stringify(item.meta, null, 2)}
                      </pre>
                    ) : null}
                  </div>
                ))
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
            <CardContent className="space-y-6">
              <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50/80 p-4">
                <p className="text-sm font-medium text-gray-900">
                  Add important document
                </p>
                <p className="mt-1 text-xs text-gray-500">
                  You can upload multiple important PDFs. KYC documents are
                  view-only and cannot be changed here.
                </p>
                <div className="mt-4 grid gap-3 md:grid-cols-[1fr_1fr_auto]">
                  <div className="space-y-1.5">
                    <Label htmlFor="doc-label">Label (optional)</Label>
                    <Input
                      id="doc-label"
                      value={docLabel}
                      onChange={(event) => setDocLabel(event.target.value)}
                      placeholder="e.g. Board resolution"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="doc-file">PDF file</Label>
                    <Input
                      id="doc-file"
                      type="file"
                      accept="application/pdf,.pdf"
                      onChange={(event) =>
                        setDocFile(event.target.files?.[0] || null)
                      }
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
                            (isKyc
                              ? 'KYC document'
                              : 'Important document')}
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
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
