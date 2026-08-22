'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, ArrowLeft } from 'lucide-react'
import { useForm, type Resolver } from 'react-hook-form'
import toast from 'react-hot-toast'

import {
  CorporateDocumentsPanel,
  reloadCorporateDocuments,
} from '@/components/CorporateDocumentsPanel'
import CorporateReelsSection from '@/components/CorporateReelsSection'
import { ProfileLogoUploader } from '@/components/ProfileLogoUploader'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageLoader } from '@/components/ui/page-loader'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import {
  CORPORATE_SECTIONS,
  HOLDING_TYPES,
  corporateFormSchema,
  defaultCorporateFormValues,
  emptyMultilineToNull,
  emptyToNull,
  findSectionForErrors,
  sanitizeText,
  validateHoldings,
  type CorporateFormValues,
  type CorporateSectionId,
  type HoldingDraft,
} from '@/lib/corporate-form'
import { resolveUploadUrl } from '@/lib/resolve-upload-url'
import {
  getCorporate,
  updateCorporate,
  uploadCorporateLogo,
} from '@/services/admin-api/corporates'
import { listLookupMasterOptions } from '@/services/admin-api/lookup-masters'
import type { CorporateDocumentItem, LookupMasterOption } from '@/types/masters'

const NONE_VALUE = '__none__'

type CorporateEditFormProps = {
  corporateId: string
}

function formatMoney(value: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(value)
}

export default function CorporateEditForm({ corporateId }: CorporateEditFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)
  const [activeSection, setActiveSection] = useState<CorporateSectionId>('personal')
  const [formError, setFormError] = useState<string | null>(null)
  const [holdingsError, setHoldingsError] = useState<string | null>(null)
  const [userEmail, setUserEmail] = useState('')
  const [userPhone, setUserPhone] = useState('')
  const [industries, setIndustries] = useState<LookupMasterOption[]>([])
  const [subCategories, setSubCategories] = useState<LookupMasterOption[]>([])
  const [businessTypes, setBusinessTypes] = useState<LookupMasterOption[]>([])
  const [coverages, setCoverages] = useState<LookupMasterOption[]>([])
  const [holdings, setHoldings] = useState<HoldingDraft[]>([])
  const [documents, setDocuments] = useState<CorporateDocumentItem[]>([])

  const form = useForm<CorporateFormValues>({
    resolver: zodResolver(corporateFormSchema) as Resolver<CorporateFormValues>,
    defaultValues: defaultCorporateFormValues(),
    mode: 'onBlur',
  })

  const selectedIndustryId = form.watch('industryId')

  const filteredSubCategories = useMemo(() => {
    if (!selectedIndustryId) return subCategories
    return subCategories.filter(
      (item) =>
        !(item.category_id || item.industry_id) ||
        String(item.category_id || item.industry_id) === selectedIndustryId
    )
  }, [selectedIndustryId, subCategories])

  const portfolioSummary = useMemo(() => {
    const totalInvested = holdings.reduce(
      (sum, row) => sum + (Number(row.investedAmount) || 0),
      0
    )
    const currentValue = holdings.reduce(
      (sum, row) => sum + (Number(row.currentValue) || 0),
      0
    )
    const changePercent =
      totalInvested > 0
        ? Number((((currentValue - totalInvested) / totalInvested) * 100).toFixed(1))
        : 0
    return { totalInvested, currentValue, changePercent }
  }, [holdings])

  useEffect(() => {
    async function loadOptions() {
      try {
        const [industryRes, subCategoryRes, businessTypeRes, coverageRes] =
          await Promise.all([
            listLookupMasterOptions('categories'),
            listLookupMasterOptions('subcategories'),
            listLookupMasterOptions('business-types'),
            listLookupMasterOptions('cities'),
          ])
        setIndustries(industryRes.data)
        setSubCategories(subCategoryRes.data)
        setBusinessTypes(businessTypeRes.data)
        setCoverages(coverageRes.data)
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Unable to load master options.'
        )
      }
    }

    void loadOptions()
  }, [])

  useEffect(() => {
    async function loadCorporate() {
      setIsLoading(true)
      setFormError(null)
      try {
        const response = await getCorporate(corporateId)
        const corporate = response.data
        setUserEmail(corporate.email || '')
        setUserPhone(corporate.phone || '')
        setDocuments(corporate.documents || [])
        form.reset({
          companyName: corporate.company_name || '',
          contactName: corporate.contact_name || '',
          tagline: corporate.tagline || '',
          registrationNumber: corporate.registration_number || '',
          companyType: corporate.company_type || '',
          description: corporate.description || '',
          bio: corporate.bio || '',
          workLocation: corporate.work_location || '',
          introVideoUrl: corporate.intro_video_url || '',
          established: corporate.established || '',
          website: corporate.website || '',
          linkedin: corporate.linkedin || '',
          headOffice: corporate.head_office || '',
          logoUrl: corporate.logo_url || '',
          coverImage: corporate.cover_image || '',
          mapImage: corporate.map_image || '',
          address: corporate.address || '',
          boostMessage: corporate.boost_message || '',
          boostDiscountPercent:
            corporate.boost_discount_percent != null
              ? String(corporate.boost_discount_percent)
              : '',
          isProfileVerified: Boolean(corporate.is_profile_verified),
          boostEnabled: Boolean(corporate.boost_enabled),
          status: (corporate.corporate_status ||
            corporate.status ||
            'active') as CorporateFormValues['status'],
          industryId: (corporate.category_id || corporate.industry_id)
            ? String(corporate.category_id || corporate.industry_id)
            : '',
          subCategoryId: (corporate.subcategory_id || corporate.sub_category_id)
            ? String(corporate.subcategory_id || corporate.sub_category_id)
            : '',
          businessTypeId: corporate.business_type_id
            ? String(corporate.business_type_id)
            : '',
          coverageIds: (corporate.coverages || []).map((item) => String(item.id)),
        })
        setHoldings(
          (corporate.holdings || []).map((item) => ({
            type: item.type,
            name: item.name,
            investedAmount: String(item.invested_amount ?? 0),
            currentValue: String(item.current_value ?? 0),
            changePercent: String(item.change_percent ?? 0),
          }))
        )
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Unable to load corporate.'
        setFormError(message)
        toast.error(message)
        router.push('/corporates')
      } finally {
        setIsLoading(false)
      }
    }

    void loadCorporate()
  }, [corporateId, form, router])

  useEffect(() => {
    const currentSubCategory = form.getValues('subCategoryId')
    if (!currentSubCategory) return

    const stillValid = filteredSubCategories.some(
      (item) => String(item.id) === currentSubCategory
    )
    if (!stillValid) {
      form.setValue('subCategoryId', '')
    }
  }, [filteredSubCategories, form])

  async function onSubmit(values: CorporateFormValues) {
    setFormError(null)
    setHoldingsError(null)

    const holdingsValidation = validateHoldings(holdings)
    if (holdingsValidation) {
      setHoldingsError(holdingsValidation)
      setActiveSection('portfolio')
      toast.error(holdingsValidation)
      return
    }

    try {
      await updateCorporate(corporateId, {
        companyName: sanitizeText(values.companyName),
        contactName: emptyToNull(values.contactName) || undefined,
        tagline: emptyToNull(values.tagline),
        registrationNumber: emptyToNull(values.registrationNumber),
        companyType: emptyToNull(values.companyType),
        description: emptyMultilineToNull(values.description),
        bio: emptyMultilineToNull(values.bio),
        workLocation: emptyToNull(values.workLocation),
        introVideoUrl: emptyToNull(values.introVideoUrl),
        established: emptyToNull(values.established),
        website: emptyToNull(values.website),
        linkedin: emptyToNull(values.linkedin),
        headOffice: emptyMultilineToNull(values.headOffice),
        logoUrl: emptyToNull(values.logoUrl),
        coverImage: emptyToNull(values.coverImage),
        mapImage: emptyToNull(values.mapImage),
        address: emptyMultilineToNull(values.address),
        boostMessage: emptyToNull(values.boostMessage),
        boostDiscountPercent: values.boostDiscountPercent
          ? Number(values.boostDiscountPercent)
          : null,
        isProfileVerified: values.isProfileVerified,
        boostEnabled: values.boostEnabled,
        status: values.status,
        industryId: values.industryId ? Number(values.industryId) : null,
        subCategoryId: values.subCategoryId ? Number(values.subCategoryId) : null,
        businessTypeId: values.businessTypeId ? Number(values.businessTypeId) : null,
        coverageIds: values.coverageIds.map((id) => Number(id)).filter(Number.isFinite),
        holdings: holdings.map((item) => ({
          type: item.type,
          name: sanitizeText(item.name),
          investedAmount: Number(item.investedAmount || 0),
          currentValue: Number(item.currentValue || 0),
          changePercent: Number(item.changePercent || 0),
        })),
      })
      toast.success('Corporate updated successfully.')
      router.push(`/corporates/${corporateId}`)
      router.refresh()
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to update corporate.'
      setFormError(message)
      toast.error(message)
    }
  }

  function onInvalid(errors: Record<string, unknown>) {
    const section = findSectionForErrors(errors, holdingsError)
    setActiveSection(section)
    setFormError('Please fix the highlighted fields before saving.')
    toast.error('Please fix the highlighted fields before saving.')
  }

  if (isLoading) {
    return <PageLoader label="Loading corporate..." />
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Button type="button" variant="ghost" size="sm" asChild className="-ml-2 mb-1">
            <Link href={`/corporates/${corporateId}`}>
              <ArrowLeft className="mr-1 h-4 w-4" />
              Back to view
            </Link>
          </Button>
          <h1 className="text-2xl font-semibold text-slate-900">Edit Corporate</h1>
          <p className="mt-1 text-sm text-slate-500">
            Update profile by section — same layout as the corporate view.
          </p>
        </div>
      </div>

      {formError ? (
        <div
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>{formError}</p>
        </div>
      ) : null}

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit, onInvalid)} className="space-y-4">
          <Tabs
            value={activeSection}
            onValueChange={(value) => setActiveSection(value as CorporateSectionId)}
            className="space-y-4"
          >
            <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1 bg-transparent p-0">
              {CORPORATE_SECTIONS.map((section) => (
                <TabsTrigger
                  key={section.id}
                  value={section.id}
                  className="rounded-lg px-3 py-2 text-slate-700 data-[state=active]:bg-slate-950 data-[state=active]:!text-white data-[state=active]:shadow-sm"
                >
                  {section.label}
                </TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value="personal">
              <Card>
                <CardHeader>
                  <CardTitle>Personal info</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="contactName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Contact name</FormLabel>
                        <FormControl>
                          <Input placeholder="Arpitha D'Souza" maxLength={120} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="workLocation"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Work location</FormLabel>
                        <FormControl>
                          <Input placeholder="Bangalore" maxLength={200} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormItem>
                    <Label>Email</Label>
                    <Input value={userEmail || '—'} disabled readOnly />
                    <p className="text-xs text-slate-500">Managed from the user account.</p>
                  </FormItem>
                  <FormItem>
                    <Label>Mobile</Label>
                    <Input value={userPhone || '—'} disabled readOnly />
                  </FormItem>
                  <FormField
                    control={form.control}
                    name="linkedin"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>LinkedIn</FormLabel>
                        <FormControl>
                          <Input placeholder="linkedin.com/in/..." maxLength={500} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="introVideoUrl"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Intro video URL</FormLabel>
                        <FormControl>
                          <Input placeholder="https://..." maxLength={500} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="bio"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>Bio</FormLabel>
                        <FormControl>
                          <Textarea rows={4} placeholder="Short personal bio..." maxLength={2000} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="isProfileVerified"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center gap-3 space-y-0 rounded-lg border px-3 py-3">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={(value) => field.onChange(Boolean(value))}
                          />
                        </FormControl>
                        <FormLabel className="font-normal">Profile verified</FormLabel>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="boostEnabled"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center gap-3 space-y-0 rounded-lg border px-3 py-3">
                        <FormControl>
                          <Checkbox
                            checked={field.value}
                            onCheckedChange={(value) => field.onChange(Boolean(value))}
                          />
                        </FormControl>
                        <FormLabel className="font-normal">Boost enabled</FormLabel>
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="boostDiscountPercent"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Boost discount %</FormLabel>
                        <FormControl>
                          <Input type="number" min={0} max={100} placeholder="15" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="boostMessage"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Boost message</FormLabel>
                        <FormControl>
                          <Input placeholder="BOOST YOUR PROFILE..." maxLength={300} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="company">
              <Card>
                <CardHeader>
                  <CardTitle>Company detail</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2">
                  <FormField
                    control={form.control}
                    name="companyName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Company name *</FormLabel>
                        <FormControl>
                          <Input placeholder="KrishiBandhu Tech" maxLength={200} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="tagline"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Tagline</FormLabel>
                        <FormControl>
                          <Input placeholder="Discover other businesses" maxLength={200} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="registrationNumber"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Registration number</FormLabel>
                        <FormControl>
                          <Input maxLength={80} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="established"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Established</FormLabel>
                        <FormControl>
                          <Input placeholder="2023" maxLength={4} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="companyType"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Company type</FormLabel>
                        <FormControl>
                          <Input maxLength={80} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="status"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Status</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select status" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value="active">Active</SelectItem>
                            <SelectItem value="inactive">Inactive</SelectItem>
                            <SelectItem value="blocked">Blocked</SelectItem>
                            <SelectItem value="pending">Pending</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="industryId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Industry Category</FormLabel>
                        <Select
                          onValueChange={(value) =>
                            field.onChange(value === NONE_VALUE ? '' : value)
                          }
                          value={field.value || NONE_VALUE}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select industry category" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value={NONE_VALUE}>None</SelectItem>
                            {industries.map((item) => (
                              <SelectItem key={item.id} value={String(item.id)}>
                                {item.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="subCategoryId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Sub Industry Category</FormLabel>
                        <Select
                          onValueChange={(value) =>
                            field.onChange(value === NONE_VALUE ? '' : value)
                          }
                          value={field.value || NONE_VALUE}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select sub industry category" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value={NONE_VALUE}>None</SelectItem>
                            {filteredSubCategories.map((item) => (
                              <SelectItem key={item.id} value={String(item.id)}>
                                {item.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="businessTypeId"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Business type</FormLabel>
                        <Select
                          onValueChange={(value) =>
                            field.onChange(value === NONE_VALUE ? '' : value)
                          }
                          value={field.value || NONE_VALUE}
                        >
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select business type" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            <SelectItem value={NONE_VALUE}>None</SelectItem>
                            {businessTypes.map((item) => (
                              <SelectItem key={item.id} value={String(item.id)}>
                                {item.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="website"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Website</FormLabel>
                        <FormControl>
                          <Input placeholder="example.com" maxLength={500} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="logoUrl"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <ProfileLogoUploader
                          label="Company logo"
                          value={field.value || ''}
                          onChange={field.onChange}
                          upload={uploadCorporateLogo}
                          successMessage="Corporate logo uploaded."
                          disabled={form.formState.isSubmitting}
                        />
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="coverImage"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Cover image URL</FormLabel>
                        <FormControl>
                          <Input placeholder="https://... or /uploads/..." maxLength={500} {...field} />
                        </FormControl>
                        {field.value ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resolveUploadUrl(field.value)}
                            alt="Cover preview"
                            className="mt-2 h-20 w-full max-w-md rounded-lg border border-slate-200 object-cover bg-slate-50"
                          />
                        ) : null}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="mapImage"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Map image URL</FormLabel>
                        <FormControl>
                          <Input placeholder="https://... or /uploads/..." maxLength={500} {...field} />
                        </FormControl>
                        {field.value ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={resolveUploadUrl(field.value)}
                            alt="Map preview"
                            className="mt-2 h-20 w-full max-w-md rounded-lg border border-slate-200 object-cover bg-slate-50"
                          />
                        ) : null}
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="description"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>Description</FormLabel>
                        <FormControl>
                          <Textarea rows={4} maxLength={4000} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="headOffice"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>Head office</FormLabel>
                        <FormControl>
                          <Textarea rows={3} maxLength={1000} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="address"
                    render={({ field }) => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>Address</FormLabel>
                        <FormControl>
                          <Textarea rows={3} maxLength={1000} {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="coverageIds"
                    render={() => (
                      <FormItem className="md:col-span-2">
                        <FormLabel>Cities</FormLabel>
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          {coverages.map((coverage) => (
                            <FormField
                              key={coverage.id}
                              control={form.control}
                              name="coverageIds"
                              render={({ field }) => {
                                const checked = field.value.includes(String(coverage.id))
                                return (
                                  <FormItem className="flex flex-row items-center gap-3 space-y-0 rounded-lg border border-slate-200 px-3 py-2">
                                    <FormControl>
                                      <Checkbox
                                        checked={checked}
                                        onCheckedChange={(value) => {
                                          const next = value
                                            ? [...field.value, String(coverage.id)]
                                            : field.value.filter(
                                                (id) => id !== String(coverage.id)
                                              )
                                          field.onChange(next)
                                        }}
                                      />
                                    </FormControl>
                                    <FormLabel className="font-normal">
                                      {coverage.name}
                                    </FormLabel>
                                  </FormItem>
                                )
                              }}
                            />
                          ))}
                        </div>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="portfolio">
              <Card>
                <CardHeader>
                  <CardTitle>Manage Portfolio</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border bg-slate-50 px-4 py-3">
                      <p className="text-xs text-slate-500">Current value</p>
                      <p className="mt-1 font-semibold">
                        {formatMoney(portfolioSummary.currentValue)}
                      </p>
                    </div>
                    <div className="rounded-xl border bg-slate-50 px-4 py-3">
                      <p className="text-xs text-slate-500">Total invested</p>
                      <p className="mt-1 font-semibold">
                        {formatMoney(portfolioSummary.totalInvested)}
                      </p>
                    </div>
                    <div className="rounded-xl border bg-slate-50 px-4 py-3">
                      <p className="text-xs text-slate-500">Change</p>
                      <p className="mt-1 font-semibold">
                        {portfolioSummary.changePercent.toFixed(1)}%
                      </p>
                    </div>
                  </div>

                  {holdingsError ? (
                    <p className="text-sm text-red-600" role="alert">
                      {holdingsError}
                    </p>
                  ) : null}

                  <div className="flex items-center justify-between gap-3">
                    <Label className="text-base font-semibold">Holdings</Label>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setHoldingsError(null)
                        setHoldings((prev) => [
                          ...prev,
                          {
                            type: 'gold',
                            name: '',
                            investedAmount: '0',
                            currentValue: '0',
                            changePercent: '0',
                          },
                        ])
                      }}
                    >
                      Add holding
                    </Button>
                  </div>

                  {holdings.length ? (
                    holdings.map((holding, index) => (
                      <div
                        key={`holding-${index}`}
                        className="grid gap-3 rounded-lg border border-slate-100 p-3 md:grid-cols-6"
                      >
                        <div>
                          <Label>Type</Label>
                          <Select
                            value={holding.type}
                            onValueChange={(value) => {
                              setHoldingsError(null)
                              setHoldings((prev) =>
                                prev.map((row, i) =>
                                  i === index ? { ...row, type: value } : row
                                )
                              )
                            }}
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {HOLDING_TYPES.map((type) => (
                                <SelectItem key={type} value={type}>
                                  {type}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                        <div className="md:col-span-2">
                          <Label>Name *</Label>
                          <Input
                            value={holding.name}
                            maxLength={200}
                            onChange={(event) => {
                              setHoldingsError(null)
                              setHoldings((prev) =>
                                prev.map((row, i) =>
                                  i === index
                                    ? { ...row, name: event.target.value }
                                    : row
                                )
                              )
                            }}
                          />
                        </div>
                        <div>
                          <Label>Invested</Label>
                          <Input
                            type="number"
                            min={0}
                            value={holding.investedAmount}
                            onChange={(event) => {
                              setHoldingsError(null)
                              setHoldings((prev) =>
                                prev.map((row, i) =>
                                  i === index
                                    ? { ...row, investedAmount: event.target.value }
                                    : row
                                )
                              )
                            }}
                          />
                        </div>
                        <div>
                          <Label>Current</Label>
                          <Input
                            type="number"
                            min={0}
                            value={holding.currentValue}
                            onChange={(event) => {
                              setHoldingsError(null)
                              setHoldings((prev) =>
                                prev.map((row, i) =>
                                  i === index
                                    ? { ...row, currentValue: event.target.value }
                                    : row
                                )
                              )
                            }}
                          />
                        </div>
                        <div className="flex items-end gap-2">
                          <div className="flex-1">
                            <Label>Change %</Label>
                            <Input
                              type="number"
                              value={holding.changePercent}
                              onChange={(event) => {
                                setHoldingsError(null)
                                setHoldings((prev) =>
                                  prev.map((row, i) =>
                                    i === index
                                      ? { ...row, changePercent: event.target.value }
                                      : row
                                  )
                                )
                              }}
                            />
                          </div>
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                              setHoldings((prev) => prev.filter((_, i) => i !== index))
                            }
                          >
                            Remove
                          </Button>
                        </div>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-slate-500">No holdings yet. Add one to build the portfolio.</p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="assets">
              <Card>
                <CardHeader>
                  <CardTitle>Corporate Assets</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-sm text-slate-500">
                    Assets mirror portfolio holdings. Edit them under{' '}
                    <button
                      type="button"
                      className="font-medium text-blue-600 underline"
                      onClick={() => setActiveSection('portfolio')}
                    >
                      Manage Portfolio
                    </button>
                    .
                  </p>
                  {holdings.length ? (
                    holdings.map((item, index) => (
                      <div key={`asset-${index}`} className="rounded-xl border p-4">
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <p className="font-semibold text-gray-900">
                              {sanitizeText(item.name) || `Holding #${index + 1}`}
                            </p>
                            <p className="text-xs uppercase text-gray-500">{item.type}</p>
                          </div>
                        </div>
                        <div className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
                          <div>
                            <p className="text-gray-500">Invested</p>
                            <p className="font-medium">
                              {formatMoney(Number(item.investedAmount) || 0)}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-500">Current</p>
                            <p className="font-medium">
                              {formatMoney(Number(item.currentValue) || 0)}
                            </p>
                          </div>
                          <div>
                            <p className="text-gray-500">Change</p>
                            <p className="font-medium">
                              {(Number(item.changePercent) || 0).toFixed(1)}%
                            </p>
                          </div>
                        </div>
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
                <CardContent>
                  <CorporateDocumentsPanel
                    corporateId={corporateId}
                    documents={documents}
                    onChanged={async () => {
                      const next = await reloadCorporateDocuments(corporateId)
                      setDocuments(next)
                    }}
                  />
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="reels">
              <CorporateReelsSection corporateId={corporateId} />
            </TabsContent>
          </Tabs>

          <CardFooter className="flex flex-col gap-3 rounded-xl border bg-white px-6 py-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" asChild>
              <Link href={`/corporates/${corporateId}`}>Cancel</Link>
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? 'Saving changes...' : 'Save changes'}
            </Button>
          </CardFooter>
        </form>
      </Form>
    </div>
  )
}
