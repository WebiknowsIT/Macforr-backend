'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2 } from 'lucide-react'
import { useFieldArray, useForm, type Resolver } from 'react-hook-form'
import toast from 'react-hot-toast'
import { z } from 'zod'

import {
  createCompany,
  getCompany,
  updateCompany,
} from '@/services/admin-api/companies'
import { listSectorOptions } from '@/services/admin-api/sectors'
import type { SectorOption } from '@/types/masters'
import { Button } from '@/components/ui/button'
import { PageLoader } from '@/components/ui/page-loader'
import { useMinimumLoading } from '@/hooks/use-minimum-loading'
import { resolveUploadUrl } from '@/lib/resolve-upload-url'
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

const listItemSchema = z.object({
  value: z.string().trim(),
})

const boardMemberSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.'),
  designation: z.string().trim().min(1, 'Designation is required.'),
})

const documentSchema = z.object({
  category: z.string().trim().min(1, 'Category is required.'),
  label: z.string().trim().min(1, 'Label is required.'),
  fileUrl: z
    .string()
    .trim()
    .refine((value) => !value || /^https?:\/\/.+/i.test(value), {
      message: 'Enter a valid file URL.',
    }),
})

const companySchema = z.object({
  sectorId: z.string().min(1, 'Sector is required.'),
  name: z.string().trim().min(2, 'Company name is required.'),
  legalName: z.string().trim().optional(),
  symbol: z.string().trim().optional(),
  logoUrl: z.string().trim().optional(),
  about: z.string().trim().optional(),
  source: z.enum(['system', 'external', 'corporate']),
  status: z.enum(['active', 'inactive']),
  displayOrder: z.coerce.number().min(0),
  strengths: z.array(listItemSchema),
  weaknesses: z.array(listItemSchema),
  exchange: z.string().trim().optional(),
  marketCap: z.string().trim().optional(),
  peRatio: z.string().trim().optional(),
  pbRatio: z.string().trim().optional(),
  roe: z.string().trim().optional(),
  dividendYield: z.string().trim().optional(),
  faceValue: z.string().trim().optional(),
  eps: z.string().trim().optional(),
  boardMembers: z.array(boardMemberSchema),
  documents: z.array(documentSchema),
})

type CompanyFormValues = z.infer<typeof companySchema>

type CompanyFormProps = {
  mode: 'create' | 'edit'
  companyId?: string
}

function toOptionalNumber(value?: string) {
  const trimmed = value?.trim() ?? ''
  if (!trimmed) return null
  const parsed = Number(trimmed)
  return Number.isFinite(parsed) ? parsed : null
}

export default function CompanyForm({ mode, companyId }: CompanyFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(mode === 'edit')
  const showLoader = useMinimumLoading(isLoading)
  const [sectorOptions, setSectorOptions] = useState<SectorOption[]>([])

  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companySchema) as Resolver<CompanyFormValues>,
    defaultValues: {
      sectorId: '',
      name: '',
      legalName: '',
      symbol: '',
      logoUrl: '',
      about: '',
      source: 'system',
      status: 'active',
      displayOrder: 0,
      strengths: [{ value: '' }],
      weaknesses: [{ value: '' }],
      exchange: '',
      marketCap: '',
      peRatio: '',
      pbRatio: '',
      roe: '',
      dividendYield: '',
      faceValue: '',
      eps: '',
      boardMembers: [{ name: '', designation: '' }],
      documents: [{ category: 'Annual Reports', label: '', fileUrl: '' }],
    },
  })

  const strengthsField = useFieldArray({ control: form.control, name: 'strengths' })
  const weaknessesField = useFieldArray({ control: form.control, name: 'weaknesses' })
  const boardField = useFieldArray({ control: form.control, name: 'boardMembers' })
  const documentsField = useFieldArray({ control: form.control, name: 'documents' })

  useEffect(() => {
    async function loadOptions() {
      try {
        const response = await listSectorOptions()
        setSectorOptions(response.data)
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Unable to load sectors.'
        )
      }
    }

    void loadOptions()
  }, [])

  useEffect(() => {
    if (mode !== 'edit' || !companyId) return
    const id = companyId

    async function loadCompany() {
      setIsLoading(true)
      try {
        const response = await getCompany(id)
        const company = response.data
        const fundamentals = company.fundamentals

        form.reset({
          sectorId: String(company.sectorId),
          name: company.name,
          legalName: company.legalName || '',
          symbol: company.symbol || '',
          logoUrl: company.logoUrl || '',
          about: company.about || '',
          source: company.source,
          status: company.status,
          displayOrder: company.displayOrder,
          strengths: (company.strengths?.length ? company.strengths : ['']).map(
            (value) => ({ value })
          ),
          weaknesses: (company.weaknesses?.length ? company.weaknesses : ['']).map(
            (value) => ({ value })
          ),
          exchange: fundamentals?.exchange || '',
          marketCap: fundamentals?.market_cap || '',
          peRatio: fundamentals?.pe_ratio != null ? String(fundamentals.pe_ratio) : '',
          pbRatio: fundamentals?.pb_ratio != null ? String(fundamentals.pb_ratio) : '',
          roe: fundamentals?.roe != null ? String(fundamentals.roe) : '',
          dividendYield:
            fundamentals?.dividend_yield != null
              ? String(fundamentals.dividend_yield)
              : '',
          faceValue:
            fundamentals?.face_value != null ? String(fundamentals.face_value) : '',
          eps: fundamentals?.eps != null ? String(fundamentals.eps) : '',
          boardMembers: company.boardMembers?.length
            ? company.boardMembers.map((member) => ({
                name: member.name,
                designation: member.designation,
              }))
            : [{ name: '', designation: '' }],
          documents: company.documents?.length
            ? company.documents.map((doc) => ({
                category: doc.category,
                label: doc.label,
                fileUrl: doc.file_url,
              }))
            : [{ category: 'Annual Reports', label: '', fileUrl: '' }],
        })
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Unable to load company.'
        )
        router.push('/masters/companies')
      } finally {
        setIsLoading(false)
      }
    }

    void loadCompany()
  }, [companyId, form, mode, router])

  async function onSubmit(values: CompanyFormValues) {
    try {
      const payload = {
        sectorId: Number(values.sectorId),
        name: values.name,
        legalName: values.legalName,
        symbol: values.symbol,
        logoUrl: values.logoUrl,
        about: values.about,
        source: values.source,
        status: values.status,
        displayOrder: values.displayOrder,
        strengths: values.strengths.map((item) => item.value).filter(Boolean),
        weaknesses: values.weaknesses.map((item) => item.value).filter(Boolean),
        fundamentals: {
          exchange: values.exchange,
          marketCap: values.marketCap,
          peRatio: toOptionalNumber(values.peRatio),
          pbRatio: toOptionalNumber(values.pbRatio),
          roe: toOptionalNumber(values.roe),
          dividendYield: toOptionalNumber(values.dividendYield),
          faceValue: toOptionalNumber(values.faceValue),
          eps: toOptionalNumber(values.eps),
        },
        boardMembers: values.boardMembers.filter(
          (member) => member.name.trim() && member.designation.trim()
        ),
        documents: values.documents.filter(
          (doc) => doc.category.trim() && doc.label.trim() && doc.fileUrl.trim()
        ),
      }

      if (mode === 'create') {
        await createCompany(payload)
        toast.success('Company created successfully.')
      } else if (companyId) {
        await updateCompany(companyId, payload)
        toast.success('Company updated successfully.')
      }

      router.push('/masters/companies')
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to save company.'
      )
    }
  }

  if (showLoader) {
    return <PageLoader />
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Company details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="sectorId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Sector</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select sector" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {sectorOptions.map((sector) => (
                        <SelectItem key={sector.id} value={String(sector.id)}>
                          {sector.name}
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
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Company name</FormLabel>
                  <FormControl>
                    <Input placeholder="National Stock Exchange Ltd" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="legalName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Legal name</FormLabel>
                  <FormControl>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="symbol"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Symbol</FormLabel>
                  <FormControl>
                    <Input placeholder="NSE" {...field} />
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
              name="displayOrder"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Display order</FormLabel>
                  <FormControl>
                    <Input type="number" min={0} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="source"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Source</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="system">System</SelectItem>
                      <SelectItem value="external">External</SelectItem>
                      <SelectItem value="corporate">Corporate</SelectItem>
                    </SelectContent>
                  </Select>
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
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="active">Active</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="about"
              render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel>About</FormLabel>
                  <FormControl>
                    <Textarea rows={5} placeholder="About the company" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Fundamentals</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <FormField control={form.control} name="exchange" render={({ field }) => (
              <FormItem><FormLabel>Exchange</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="marketCap" render={({ field }) => (
              <FormItem><FormLabel>Market cap</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="peRatio" render={({ field }) => (
              <FormItem><FormLabel>P/E ratio</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="pbRatio" render={({ field }) => (
              <FormItem><FormLabel>P/B ratio</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="roe" render={({ field }) => (
              <FormItem><FormLabel>ROE</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="dividendYield" render={({ field }) => (
              <FormItem><FormLabel>Dividend yield</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="faceValue" render={({ field }) => (
              <FormItem><FormLabel>Face value</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="eps" render={({ field }) => (
              <FormItem><FormLabel>EPS</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
            )} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Strengths</CardTitle>
            <Button type="button" variant="outline" size="sm" onClick={() => strengthsField.append({ value: '' })}>
              <Plus className="mr-1 h-4 w-4" /> Add
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {strengthsField.fields.map((field, index) => (
              <div key={field.id} className="flex gap-2">
                <FormField control={form.control} name={`strengths.${index}.value`} render={({ field: inputField }) => (
                  <FormItem className="flex-1"><FormControl><Input placeholder="Strength point" {...inputField} /></FormControl><FormMessage /></FormItem>
                )} />
                <Button type="button" variant="ghost" size="icon" onClick={() => strengthsField.remove(index)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Weaknesses</CardTitle>
            <Button type="button" variant="outline" size="sm" onClick={() => weaknessesField.append({ value: '' })}>
              <Plus className="mr-1 h-4 w-4" /> Add
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {weaknessesField.fields.map((field, index) => (
              <div key={field.id} className="flex gap-2">
                <FormField control={form.control} name={`weaknesses.${index}.value`} render={({ field: inputField }) => (
                  <FormItem className="flex-1"><FormControl><Input placeholder="Weakness point" {...inputField} /></FormControl><FormMessage /></FormItem>
                )} />
                <Button type="button" variant="ghost" size="icon" onClick={() => weaknessesField.remove(index)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Board of directors</CardTitle>
            <Button type="button" variant="outline" size="sm" onClick={() => boardField.append({ name: '', designation: '' })}>
              <Plus className="mr-1 h-4 w-4" /> Add
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {boardField.fields.map((field, index) => (
              <div key={field.id} className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
                <FormField control={form.control} name={`boardMembers.${index}.name`} render={({ field: inputField }) => (
                  <FormItem><FormLabel>Name</FormLabel><FormControl><Input {...inputField} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name={`boardMembers.${index}.designation`} render={({ field: inputField }) => (
                  <FormItem><FormLabel>Designation</FormLabel><FormControl><Input {...inputField} /></FormControl><FormMessage /></FormItem>
                )} />
                <Button type="button" variant="ghost" size="icon" className="mt-8" onClick={() => boardField.remove(index)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Documents</CardTitle>
            <Button type="button" variant="outline" size="sm" onClick={() => documentsField.append({ category: 'Annual Reports', label: '', fileUrl: '' })}>
              <Plus className="mr-1 h-4 w-4" /> Add
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {documentsField.fields.map((field, index) => (
              <div key={field.id} className="grid gap-3 md:grid-cols-3">
                <FormField control={form.control} name={`documents.${index}.category`} render={({ field: inputField }) => (
                  <FormItem><FormLabel>Category</FormLabel><FormControl><Input {...inputField} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name={`documents.${index}.label`} render={({ field: inputField }) => (
                  <FormItem><FormLabel>Label</FormLabel><FormControl><Input placeholder="FY 2023" {...inputField} /></FormControl><FormMessage /></FormItem>
                )} />
                <FormField control={form.control} name={`documents.${index}.fileUrl`} render={({ field: inputField }) => (
                  <FormItem><FormLabel>File URL</FormLabel><FormControl><Input placeholder="https://..." {...inputField} /></FormControl><FormMessage /></FormItem>
                )} />
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardFooter className="flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" asChild>
              <Link href="/masters/companies">Cancel</Link>
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting
                ? mode === 'create'
                  ? 'Creating company...'
                  : 'Saving changes...'
                : mode === 'create'
                  ? 'Create company'
                  : 'Save changes'}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </Form>
  )
}
