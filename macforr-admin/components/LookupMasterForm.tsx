'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, type Resolver } from 'react-hook-form'
import toast from 'react-hot-toast'
import { z } from 'zod'

import type { LookupMasterConfig } from '@/components/LookupMasterListPage'
import {
  createLookupMaster,
  getLookupMaster,
  listLookupMasterOptions,
  updateLookupMaster,
} from '@/services/admin-api/lookup-masters'
import type { LookupMasterOption } from '@/types/masters'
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
import { Textarea } from '@/components/ui/textarea'

const schema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.'),
  slug: z.string().trim().optional(),
  description: z.string().trim().optional(),
  displayOrder: z.coerce.number().min(0, 'Display order cannot be negative.'),
  status: z.enum(['active', 'inactive']),
  industryId: z.string().optional(),
  stateId: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

type LookupMasterFormProps = {
  config: LookupMasterConfig
  mode: 'create' | 'edit'
  itemId?: string
}

export default function LookupMasterForm({
  config,
  mode,
  itemId,
}: LookupMasterFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(mode === 'edit')
  const showLoader = useMinimumLoading(isLoading)
  const [industries, setIndustries] = useState<LookupMasterOption[]>([])
  const [states, setStates] = useState<LookupMasterOption[]>([])

  const form = useForm<FormValues>({
    resolver: zodResolver(schema) as Resolver<FormValues>,
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      displayOrder: 0,
      status: 'active',
      industryId: '',
      stateId: '',
    },
  })

  useEffect(() => {
    if (!(config.showCategory || config.showIndustry)) return

    async function loadCategories() {
      try {
        const response = await listLookupMasterOptions('categories')
        setIndustries(response.data)
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Unable to load categories.'
        )
      }
    }

    void loadCategories()
  }, [config.showCategory, config.showIndustry])

  useEffect(() => {
    if (!config.showState) return

    async function loadStates() {
      try {
        const response = await listLookupMasterOptions('states')
        setStates(response.data)
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Unable to load states.'
        )
      }
    }

    void loadStates()
  }, [config.showState])

  useEffect(() => {
    if (mode !== 'edit' || !itemId) return
    const id = itemId

    async function loadItem() {
      setIsLoading(true)
      try {
        const response = await getLookupMaster(config.resource, id)
        const item = response.data
        form.reset({
          name: item.name,
          slug: item.slug,
          description: item.description || '',
          displayOrder: item.display_order,
          status: item.status,
          industryId: item.category_id
            ? String(item.category_id)
            : item.industry_id
              ? String(item.industry_id)
              : '',
          stateId: item.state_id ? String(item.state_id) : '',
        })
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : `Unable to load ${config.singular.toLowerCase()}.`
        )
        router.push(config.listPath)
      } finally {
        setIsLoading(false)
      }
    }

    void loadItem()
  }, [config.listPath, config.resource, config.singular, form, itemId, mode, router])

  async function onSubmit(values: FormValues) {
    try {
      const payload = {
        name: values.name,
        slug: values.slug || undefined,
        description: values.description,
        displayOrder: values.displayOrder,
        status: values.status,
        ...(config.showCategory || config.showIndustry
          ? {
              categoryId: values.industryId ? Number(values.industryId) : null,
              industryId: values.industryId ? Number(values.industryId) : null,
            }
          : {}),
        ...(config.showState
          ? {
              stateId: values.stateId ? Number(values.stateId) : null,
            }
          : {}),
      }

      if (mode === 'create') {
        await createLookupMaster(config.resource, payload)
        toast.success(`${config.singular} created successfully.`)
      } else if (itemId) {
        await updateLookupMaster(config.resource, itemId, payload)
        toast.success(`${config.singular} updated successfully.`)
      }

      router.push(config.listPath)
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : `Unable to save ${config.singular.toLowerCase()}.`
      )
    }
  }

  if (showLoader) {
    return <PageLoader />
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {mode === 'create' ? `Add ${config.singular}` : `Edit ${config.singular}`}
        </CardTitle>
      </CardHeader>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Name</FormLabel>
                  <FormControl>
                    <Input placeholder={config.singular} {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="slug"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Slug (optional)</FormLabel>
                  <FormControl>
                    <Input placeholder="auto-generated-from-name" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            {config.showCategory || config.showIndustry ? (
              <FormField
                control={form.control}
                name="industryId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Industry Category</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value || undefined}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select industry category" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {industries.map((industry) => (
                          <SelectItem key={industry.id} value={String(industry.id)}>
                            {industry.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}
            {config.showState ? (
              <FormField
                control={form.control}
                name="stateId"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>State</FormLabel>
                    <Select
                      onValueChange={field.onChange}
                      value={field.value || undefined}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select state" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {states.map((state) => (
                          <SelectItem key={state.id} value={String(state.id)}>
                            {state.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            ) : null}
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
                        <SelectValue placeholder="Select status" />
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
              name="description"
              render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea
                      rows={4}
                      placeholder={`${config.singular} description`}
                      {...field}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
          <CardFooter className="flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" asChild>
              <Link href={config.listPath}>Cancel</Link>
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting
                ? mode === 'create'
                  ? `Creating ${config.singular.toLowerCase()}...`
                  : 'Saving changes...'
                : mode === 'create'
                  ? `Create ${config.singular.toLowerCase()}`
                  : 'Save changes'}
            </Button>
          </CardFooter>
        </form>
      </Form>
    </Card>
  )
}
