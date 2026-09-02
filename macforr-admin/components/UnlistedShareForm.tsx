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
  createUnlistedShare,
  getUnlistedShare,
  updateUnlistedShare,
} from '@/services/admin-api/unlisted-shares'
import { listCompanyOptions } from '@/services/admin-api/companies'
import type { CompanyOption } from '@/types/unlisted-shares'
import { Button } from '@/components/ui/button'
import { PageLoader } from '@/components/ui/page-loader'
import { useMinimumLoading } from '@/hooks/use-minimum-loading'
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

const tierSchema = z.object({
  minQty: z.coerce.number().min(1, 'Min qty must be at least 1'),
  maxQty: z.string().trim().optional(),
  ratePerShare: z.coerce.number().min(0, 'Rate must be 0 or more'),
})

const shareholdingRowSchema = z.object({
  fiscalYear: z.string().trim().min(2, 'Fiscal year is required'),
  category: z.string().trim().min(1, 'Category is required'),
  percentage: z.coerce.number().min(0, 'Min 0%').max(100, 'Max 100%'),
})

const unlistedShareSchema = z
  .object({
    companyId: z.string().optional(),
    type: z.literal('unlisted_share'),
    source: z.enum(['corporate', 'external', 'system']),
    name: z.string().trim().min(2, 'Name is required'),
    price: z.coerce.number().min(0),
    availableQty: z.coerce.number().min(0),
    minPurchaseQty: z.coerce.number().min(1),
    settlementDate: z.string().optional(),
    displayOrder: z.coerce.number().min(0),
    status: z.enum(['active', 'inactive', 'blocked']),
    pricingTiers: z.array(tierSchema),
    shareholdingRows: z.array(shareholdingRowSchema),
  })
  .superRefine((data, ctx) => {
    if (!data.companyId) {
      ctx.addIssue({
        code: 'custom',
        message: 'Company is required for unlisted shares',
        path: ['companyId'],
      })
    }
  })

type UnlistedShareFormValues = z.infer<typeof unlistedShareSchema>

function flattenShareholdingPattern(
  pattern?: { years?: Array<{ fiscalYear: string; items: Array<{ category: string; percentage: number }> }> }
) {
  if (!pattern?.years?.length) {
    return []
  }

  return pattern.years.flatMap((year) =>
    year.items.map((item) => ({
      fiscalYear: year.fiscalYear,
      category: item.category,
      percentage: item.percentage,
    }))
  )
}

function groupShareholdingRows(
  rows: Array<{ fiscalYear: string; category: string; percentage: number }>
) {
  const grouped = new Map<string, Array<{ category: string; percentage: number; sortOrder: number }>>()

  rows.forEach((row) => {
    const fiscalYear = row.fiscalYear.trim()
    if (!grouped.has(fiscalYear)) {
      grouped.set(fiscalYear, [])
    }

    grouped.get(fiscalYear)?.push({
      category: row.category.trim(),
      percentage: row.percentage,
      sortOrder: grouped.get(fiscalYear)?.length || 0,
    })
  })

  return [...grouped.entries()].map(([fiscalYear, items]) => ({
    fiscalYear,
    items,
  }))
}

type UnlistedShareFormProps = {
  mode: 'create' | 'edit'
  shareId?: string
}

export default function UnlistedShareForm({ mode, shareId }: UnlistedShareFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(mode === 'edit')
  const showLoader = useMinimumLoading(isLoading)
  const [companies, setCompanies] = useState<CompanyOption[]>([])

  const form = useForm<UnlistedShareFormValues>({
    resolver: zodResolver(unlistedShareSchema) as Resolver<UnlistedShareFormValues>,
    defaultValues: {
      companyId: '',
      type: 'unlisted_share',
      source: 'system',
      name: '',
      price: 0,
      availableQty: 0,
      minPurchaseQty: 1,
      settlementDate: '',
      displayOrder: 0,
      status: 'active',
      pricingTiers: [{ minQty: 1, maxQty: '', ratePerShare: 0 }],
      shareholdingRows: [],
    },
  })

  const tiersField = useFieldArray({ control: form.control, name: 'pricingTiers' })
  const shareholdingField = useFieldArray({ control: form.control, name: 'shareholdingRows' })

  useEffect(() => {
    async function loadCompanies() {
      try {
        const response = await listCompanyOptions()
        setCompanies(response.data)
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Unable to load companies.'
        )
      }
    }
    void loadCompanies()
  }, [])

  useEffect(() => {
    if (mode !== 'edit' || !shareId) return
    const id = shareId

    async function loadShare() {
      setIsLoading(true)
      try {
        const response = await getUnlistedShare(id)
        const share = response.data

        form.reset({
          companyId: share.companyId ? String(share.companyId) : '',
          type: share.type,
          source: share.source,
          name: share.name,
          price: share.price,
          availableQty: share.availableQty,
          minPurchaseQty: share.minPurchaseQty,
          settlementDate: share.settlementDate || '',
          displayOrder: share.displayOrder,
          status: share.status,
          pricingTiers: share.pricingTiers?.length
            ? share.pricingTiers.map((tier) => ({
                minQty: tier.minQty,
                maxQty: tier.maxQty != null ? String(tier.maxQty) : '',
                ratePerShare: tier.ratePerShare,
              }))
            : [{ minQty: 1, maxQty: '', ratePerShare: share.price }],
          shareholdingRows: flattenShareholdingPattern(share.shareholdingPattern),
        })
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Unable to load unlisted share.'
        )
        router.push('/masters/unlisted-shares')
      } finally {
        setIsLoading(false)
      }
    }

    void loadShare()
  }, [shareId, form, mode, router])

  async function onSubmit(values: UnlistedShareFormValues) {
    try {
      const payload = {
        companyId: values.companyId ? Number(values.companyId) : null,
        type: values.type,
        source: values.source,
        name: values.name,
        price: values.price,
        availableQty: values.availableQty,
        minPurchaseQty: values.minPurchaseQty,
        settlementDate: values.settlementDate || null,
        displayOrder: values.displayOrder,
        status: values.status,
        pricingTiers: values.pricingTiers.map((tier, index) => ({
          minQty: tier.minQty,
          maxQty: tier.maxQty?.trim() ? Number(tier.maxQty) : null,
          ratePerShare: tier.ratePerShare,
          sortOrder: index,
        })),
        shareholdingPattern: groupShareholdingRows(values.shareholdingRows),
      }

      if (mode === 'create') {
        await createUnlistedShare(payload)
        toast.success('Unlisted share created successfully.')
      } else if (shareId) {
        await updateUnlistedShare(shareId, payload)
        toast.success('Unlisted share updated successfully.')
      }

      router.push('/masters/unlisted-shares')
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to save unlisted share.'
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
            <CardTitle>Unlisted Share details</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="type"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Type</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value} disabled>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="unlisted_share">Unlisted Share</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="companyId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Company *</FormLabel>
                  <Select
                    onValueChange={(value) =>
                      field.onChange(value === 'none' ? '' : value)
                    }
                    value={field.value || 'none'}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select company" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {companies.map((company) => (
                        <SelectItem key={company.id} value={String(company.id)}>
                          {company.name}
                          {company.sector_name ? ` (${company.sector_name})` : ''}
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
                  <FormLabel>Display name</FormLabel>
                  <FormControl>
                    <Input placeholder="Zepto CCPS" {...field} />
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
              name="price"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Current price (₹)</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" min={0} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="availableQty"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Available quantity</FormLabel>
                  <FormControl>
                    <Input type="number" step="1" min={0} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="minPurchaseQty"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Min purchase qty</FormLabel>
                  <FormControl>
                    <Input type="number" step="1" min={1} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="settlementDate"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Settlement date</FormLabel>
                  <FormControl>
                    <Input type="date" {...field} />
                  </FormControl>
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
                      <SelectItem value="blocked">Blocked</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Tiered pricing</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                tiersField.append({ minQty: 1, maxQty: '', ratePerShare: 0 })
              }
            >
              <Plus className="mr-1 h-4 w-4" /> Add tier
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {tiersField.fields.map((field, index) => (
              <div
                key={field.id}
                className="grid gap-3 rounded-lg border border-slate-100 p-4 md:grid-cols-[1fr_1fr_1fr_auto]"
              >
                <FormField
                  control={form.control}
                  name={`pricingTiers.${index}.minQty`}
                  render={({ field: inputField }) => (
                    <FormItem>
                      <FormLabel>Min qty</FormLabel>
                      <FormControl>
                        <Input type="number" min={1} {...inputField} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`pricingTiers.${index}.maxQty`}
                  render={({ field: inputField }) => (
                    <FormItem>
                      <FormLabel>Max qty (optional)</FormLabel>
                      <FormControl>
                        <Input type="number" min={1} placeholder="Open ended" {...inputField} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`pricingTiers.${index}.ratePerShare`}
                  render={({ field: inputField }) => (
                    <FormItem>
                      <FormLabel>Rate per share (₹)</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" min={0} {...inputField} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="mt-8"
                  onClick={() => tiersField.remove(index)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Shareholding pattern</CardTitle>
              <p className="mt-1 text-sm text-slate-500">
                Add ownership breakdown by fiscal year (shown on investor share detail).
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                shareholdingField.append({
                  fiscalYear: 'FY26',
                  category: '',
                  percentage: 0,
                })
              }
            >
              <Plus className="mr-1 h-4 w-4" /> Add row
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {shareholdingField.fields.length === 0 ? (
              <p className="text-sm text-slate-500">No shareholding rows added yet.</p>
            ) : null}
            {shareholdingField.fields.map((field, index) => (
              <div
                key={field.id}
                className="grid gap-3 rounded-lg border border-slate-100 p-4 md:grid-cols-[1fr_2fr_1fr_auto]"
              >
                <FormField
                  control={form.control}
                  name={`shareholdingRows.${index}.fiscalYear`}
                  render={({ field: inputField }) => (
                    <FormItem>
                      <FormLabel>Fiscal year</FormLabel>
                      <FormControl>
                        <Input placeholder="FY26" {...inputField} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`shareholdingRows.${index}.category`}
                  render={({ field: inputField }) => (
                    <FormItem>
                      <FormLabel>Category</FormLabel>
                      <FormControl>
                        <Input placeholder="Individuals" {...inputField} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name={`shareholdingRows.${index}.percentage`}
                  render={({ field: inputField }) => (
                    <FormItem>
                      <FormLabel>Percentage (%)</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" min={0} max={100} {...inputField} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="mt-8"
                  onClick={() => shareholdingField.remove(index)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardFooter className="flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" asChild>
              <Link href="/masters/unlisted-shares">Cancel</Link>
            </Button>
            <Button type="submit" variant="primary" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting
                ? mode === 'create'
                  ? 'Creating unlisted share...'
                  : 'Saving changes...'
                : mode === 'create'
                  ? 'Create unlisted share'
                  : 'Save changes'}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </Form>
  )
}
