'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, type Resolver } from 'react-hook-form'
import toast from 'react-hot-toast'
import { z } from 'zod'

import { getCorporate, updateCorporate } from '@/services/admin-api/corporates'
import { listLookupMasterOptions } from '@/services/admin-api/lookup-masters'
import type { LookupMasterOption } from '@/types/masters'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { PageLoader } from '@/components/ui/page-loader'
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
import { resolveUploadUrl } from '@/lib/resolve-upload-url'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

const NONE_VALUE = '__none__'

const HOLDING_TYPES = [
  'gold',
  'silver',
  'unlisted_share',
  'fd',
  'ipo',
] as const

type HoldingDraft = {
  type: string
  name: string
  investedAmount: string
  currentValue: string
  changePercent: string
}

const schema = z.object({
  companyName: z.string().trim().min(2, 'Company name is required.'),
  contactName: z.string().trim().optional(),
  tagline: z.string().trim().optional(),
  registrationNumber: z.string().trim().optional(),
  companyType: z.string().trim().optional(),
  description: z.string().trim().optional(),
  bio: z.string().trim().optional(),
  workLocation: z.string().trim().optional(),
  introVideoUrl: z.string().trim().optional(),
  established: z.string().trim().optional(),
  website: z.string().trim().optional(),
  linkedin: z.string().trim().optional(),
  headOffice: z.string().trim().optional(),
  logoUrl: z.string().trim().optional(),
  coverImage: z.string().trim().optional(),
  mapImage: z.string().trim().optional(),
  address: z.string().trim().optional(),
  boostMessage: z.string().trim().optional(),
  boostDiscountPercent: z.string().trim().optional(),
  isProfileVerified: z.boolean(),
  boostEnabled: z.boolean(),
  status: z.enum(['active', 'inactive', 'blocked', 'pending']),
  industryId: z.string().optional(),
  subCategoryId: z.string().optional(),
  businessTypeId: z.string().optional(),
  coverageIds: z.array(z.string()),
})

type FormValues = z.infer<typeof schema>

type CorporateEditFormProps = {
  corporateId: string
}

export default function CorporateEditForm({ corporateId }: CorporateEditFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)
  const [userEmail, setUserEmail] = useState('')
  const [userPhone, setUserPhone] = useState('')
  const [industries, setIndustries] = useState<LookupMasterOption[]>([])
  const [subCategories, setSubCategories] = useState<LookupMasterOption[]>([])
  const [businessTypes, setBusinessTypes] = useState<LookupMasterOption[]>([])
  const [coverages, setCoverages] = useState<LookupMasterOption[]>([])
  const [holdings, setHoldings] = useState<HoldingDraft[]>([])

  const form = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: {
      companyName: '',
      contactName: '',
      tagline: '',
      registrationNumber: '',
      companyType: '',
      description: '',
      bio: '',
      workLocation: '',
      introVideoUrl: '',
      established: '',
      website: '',
      linkedin: '',
      headOffice: '',
      logoUrl: '',
      coverImage: '',
      mapImage: '',
      address: '',
      boostMessage: '',
      boostDiscountPercent: '',
      isProfileVerified: false,
      boostEnabled: false,
      status: 'active',
      industryId: '',
      subCategoryId: '',
      businessTypeId: '',
      coverageIds: [],
    },
  })

  const selectedIndustryId = form.watch('industryId')

  const filteredSubCategories = useMemo(() => {
    if (!selectedIndustryId) return subCategories
    return subCategories.filter(
      (item) => !item.industry_id || String(item.industry_id) === selectedIndustryId
    )
  }, [selectedIndustryId, subCategories])

  useEffect(() => {
    async function loadOptions() {
      try {
        const [industryRes, subCategoryRes, businessTypeRes, coverageRes] =
          await Promise.all([
            listLookupMasterOptions('industries'),
            listLookupMasterOptions('sub-categories'),
            listLookupMasterOptions('business-types'),
            listLookupMasterOptions('coverages'),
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
      try {
        const response = await getCorporate(corporateId)
        const corporate = response.data
        setUserEmail(corporate.email || '')
        setUserPhone(corporate.phone || '')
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
          status: (corporate.corporate_status || corporate.status || 'active') as FormValues['status'],
          industryId: corporate.industry_id ? String(corporate.industry_id) : '',
          subCategoryId: corporate.sub_category_id
            ? String(corporate.sub_category_id)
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
        toast.error(
          error instanceof Error ? error.message : 'Unable to load corporate.'
        )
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

  async function onSubmit(values: FormValues) {
    try {
      await updateCorporate(corporateId, {
        companyName: values.companyName,
        contactName: values.contactName || undefined,
        tagline: values.tagline || null,
        registrationNumber: values.registrationNumber || null,
        companyType: values.companyType || null,
        description: values.description || null,
        bio: values.bio || null,
        workLocation: values.workLocation || null,
        introVideoUrl: values.introVideoUrl || null,
        established: values.established || null,
        website: values.website || null,
        linkedin: values.linkedin || null,
        headOffice: values.headOffice || null,
        logoUrl: values.logoUrl || null,
        coverImage: values.coverImage || null,
        mapImage: values.mapImage || null,
        address: values.address || null,
        boostMessage: values.boostMessage || null,
        boostDiscountPercent: values.boostDiscountPercent
          ? Number(values.boostDiscountPercent)
          : null,
        isProfileVerified: values.isProfileVerified,
        boostEnabled: values.boostEnabled,
        status: values.status,
        industryId: values.industryId ? Number(values.industryId) : null,
        subCategoryId: values.subCategoryId ? Number(values.subCategoryId) : null,
        businessTypeId: values.businessTypeId ? Number(values.businessTypeId) : null,
        coverageIds: values.coverageIds.map((id) => Number(id)),
        holdings: holdings.map((item) => ({
          type: item.type,
          name: item.name,
          investedAmount: Number(item.investedAmount || 0),
          currentValue: Number(item.currentValue || 0),
          changePercent: Number(item.changePercent || 0),
        })),
      })
      toast.success('Corporate updated successfully.')
      router.push(`/corporates/${corporateId}`)
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to update corporate.'
      )
    }
  }

  if (isLoading) {
    return <PageLoader label="Loading corporate..." />
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Edit Corporate</CardTitle>
      </CardHeader>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="companyName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Company name</FormLabel>
                  <FormControl>
                    <Input placeholder="KrishiBandhu Tech" {...field} />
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
                    <Input placeholder="Discover other businesses" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormItem>
              <Label className="font-bold">Email</Label>
              <Input value={userEmail || '—'} disabled readOnly />
            </FormItem>
            <FormItem>
              <Label className="font-bold">Mobile</Label>
              <Input value={userPhone || '—'} disabled readOnly />
            </FormItem>
            <FormField
              control={form.control}
              name="contactName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Contact name</FormLabel>
                  <FormControl>
                    <Input placeholder="Arpitha D'Souza" {...field} />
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
                    <Input placeholder="Bangalore" {...field} />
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
                    <Textarea rows={3} placeholder="Short personal bio..." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="introVideoUrl"
              render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel>Intro video URL</FormLabel>
                  <FormControl>
                    <Input placeholder="https://..." {...field} />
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
                    <Input type="number" placeholder="15" {...field} />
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
                    <Input placeholder="BOOST YOUR PROFILE..." {...field} />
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
                    <Input {...field} />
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
                    <Input placeholder="2023" {...field} />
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
                    <Input {...field} />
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
                  <FormLabel>Industry</FormLabel>
                  <Select
                    onValueChange={(value) =>
                      field.onChange(value === NONE_VALUE ? '' : value)
                    }
                    value={field.value || NONE_VALUE}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select industry" />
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
                  <FormLabel>Sub category</FormLabel>
                  <Select
                    onValueChange={(value) =>
                      field.onChange(value === NONE_VALUE ? '' : value)
                    }
                    value={field.value || NONE_VALUE}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select sub category" />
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
                    <Input placeholder="zeptonow.com" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="linkedin"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>LinkedIn</FormLabel>
                  <FormControl>
                    <Input placeholder="linkedin.com/company/zepto" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="logoUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Logo URL</FormLabel>
                  <FormControl>
                    <Input placeholder="https://... or /uploads/..." {...field} />
                  </FormControl>
                  {field.value ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resolveUploadUrl(field.value)}
                      alt="Logo preview"
                      className="mt-2 h-16 w-16 rounded-lg border border-slate-200 object-contain bg-slate-50"
                    />
                  ) : null}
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
                    <Input placeholder="https://... or /uploads/..." {...field} />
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
                    <Input placeholder="https://... or /uploads/..." {...field} />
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
                    <Textarea
                      rows={4}
                      placeholder="Smart IoT sensors and AI diagnostics..."
                      {...field}
                    />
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
                    <Textarea
                      rows={3}
                      placeholder="KiranaKart Technologies Private Limited&#10;Bengaluru, Karnataka, India"
                      {...field}
                    />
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
                    <Textarea rows={3} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="md:col-span-2 space-y-3 rounded-xl border border-slate-200 p-4">
              <div className="flex items-center justify-between gap-3">
                <Label className="text-base font-semibold">Portfolio holdings</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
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
                  }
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
                        onValueChange={(value) =>
                          setHoldings((prev) =>
                            prev.map((row, i) =>
                              i === index ? { ...row, type: value } : row
                            )
                          )
                        }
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
                      <Label>Name</Label>
                      <Input
                        value={holding.name}
                        onChange={(event) =>
                          setHoldings((prev) =>
                            prev.map((row, i) =>
                              i === index
                                ? { ...row, name: event.target.value }
                                : row
                            )
                          )
                        }
                      />
                    </div>
                    <div>
                      <Label>Invested</Label>
                      <Input
                        type="number"
                        value={holding.investedAmount}
                        onChange={(event) =>
                          setHoldings((prev) =>
                            prev.map((row, i) =>
                              i === index
                                ? { ...row, investedAmount: event.target.value }
                                : row
                            )
                          )
                        }
                      />
                    </div>
                    <div>
                      <Label>Current</Label>
                      <Input
                        type="number"
                        value={holding.currentValue}
                        onChange={(event) =>
                          setHoldings((prev) =>
                            prev.map((row, i) =>
                              i === index
                                ? { ...row, currentValue: event.target.value }
                                : row
                            )
                          )
                        }
                      />
                    </div>
                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <Label>Change %</Label>
                        <Input
                          type="number"
                          value={holding.changePercent}
                          onChange={(event) =>
                            setHoldings((prev) =>
                              prev.map((row, i) =>
                                i === index
                                  ? { ...row, changePercent: event.target.value }
                                  : row
                              )
                            )
                          }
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
                <p className="text-sm text-slate-500">No holdings yet.</p>
              )}
            </div>
            <FormField
              control={form.control}
              name="coverageIds"
              render={() => (
                <FormItem className="md:col-span-2">
                  <FormLabel>Coverage</FormLabel>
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
          <CardFooter className="flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" asChild>
              <Link href={`/corporates/${corporateId}`}>Cancel</Link>
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting ? 'Saving changes...' : 'Save changes'}
            </Button>
          </CardFooter>
        </form>
      </Form>
    </Card>
  )
}
