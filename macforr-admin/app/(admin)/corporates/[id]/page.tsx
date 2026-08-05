'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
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
import { getCorporate } from '@/services/admin-api/corporates'
import type { AdminCorporate } from '@/types/masters'

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

export default function CorporateDetailsPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const [corporate, setCorporate] = useState<AdminCorporate | null>(null)
  const [isLoading, setIsLoading] = useState(true)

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

  if (isLoading || !corporate) {
    return <PageLoader label="Loading corporate..." />
  }

  const status = corporate.corporate_status || corporate.status
  const coverageText = corporate.coverages?.length
    ? corporate.coverages.map((item) => item.name).join(', ')
    : '—'

  return (
    <div className="space-y-6">
      <div
        className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-950 via-slate-900 to-sky-900 px-6 py-7 text-white shadow-xl"
        style={
          corporate.cover_image
            ? {
                backgroundImage: `linear-gradient(90deg, rgba(2,6,23,0.88), rgba(12,74,110,0.72)), url(${corporate.cover_image})`,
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
                  src={corporate.logo_url}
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
                </div>
                <p className="max-w-3xl text-sm text-slate-300">
                  {corporate.tagline ||
                    'Corporate profile with industry classification, coverage markets, and account details.'}
                </p>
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
            <p className="text-sm text-gray-600">Industry</p>
            <p className="mt-1 text-sm font-semibold text-gray-900">
              {corporate.industry_name || '—'}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-sm text-gray-600">Established</p>
            <p className="mt-1 text-sm font-semibold text-gray-900">
              {corporate.established || '—'}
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

      <Card>
        <CardHeader>
          <CardTitle>Corporate Information</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-gray-500">Company Name</p>
              <p className="mt-1 text-sm text-gray-900">{corporate.company_name}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Tagline</p>
              <p className="mt-1 text-sm text-gray-900">{corporate.tagline || '—'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Email</p>
              <p className="mt-1 text-sm text-gray-900">{corporate.email || '—'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Phone</p>
              <p className="mt-1 text-sm text-gray-900">{corporate.phone || '—'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Website</p>
              <p className="mt-1 text-sm text-gray-900">{corporate.website || '—'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">LinkedIn</p>
              <p className="mt-1 text-sm text-gray-900">{corporate.linkedin || '—'}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Industry</p>
              <p className="mt-1 text-sm text-gray-900">
                {corporate.industry_name || '—'}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Sub Category</p>
              <p className="mt-1 text-sm text-gray-900">
                {corporate.sub_category_name || '—'}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Business Type</p>
              <p className="mt-1 text-sm text-gray-900">
                {corporate.business_type_name || '—'}
              </p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Coverage</p>
              <p className="mt-1 text-sm text-gray-900">{coverageText}</p>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">Status</p>
              <div className="mt-1">
                <StatusBadge status={status} />
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-gray-500">KYC Status</p>
              <div className="mt-1">
                <StatusBadge status={corporate.kyc_status} />
              </div>
            </div>
          </div>
          <Separator />
          <div>
            <p className="text-sm font-medium text-gray-500">Description</p>
            <p className="mt-1 text-sm leading-6 text-gray-900">
              {corporate.description || '—'}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Head Office</p>
            <p className="mt-1 whitespace-pre-line text-sm text-gray-900">
              {corporate.head_office || '—'}
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-gray-500">Address</p>
            <p className="mt-1 whitespace-pre-line text-sm text-gray-900">
              {corporate.address || '—'}
            </p>
          </div>
          {(corporate.cover_image || corporate.map_image || corporate.logo_url) && (
            <div className="grid gap-4 md:grid-cols-3">
              {corporate.logo_url ? (
                <div>
                  <p className="mb-2 text-sm font-medium text-gray-500">Logo</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={corporate.logo_url}
                    alt="Logo"
                    className="h-24 w-24 rounded-xl border border-slate-200 object-cover"
                  />
                </div>
              ) : null}
              {corporate.cover_image ? (
                <div>
                  <p className="mb-2 text-sm font-medium text-gray-500">Cover</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={corporate.cover_image}
                    alt="Cover"
                    className="h-24 w-full rounded-xl border border-slate-200 object-cover"
                  />
                </div>
              ) : null}
              {corporate.map_image ? (
                <div>
                  <p className="mb-2 text-sm font-medium text-gray-500">Map</p>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={corporate.map_image}
                    alt="Map"
                    className="h-24 w-full rounded-xl border border-slate-200 object-cover"
                  />
                </div>
              ) : null}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
