'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, type Resolver } from 'react-hook-form'
import toast from 'react-hot-toast'
import { z } from 'zod'

import {
  createSector,
  getSector,
  updateSector,
} from '@/services/admin-api/sectors'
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

const sectorSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.'),
  slug: z.string().trim().optional(),
  description: z.string().trim().optional(),
  iconUrl: z.string().trim().optional(),
  displayOrder: z.coerce.number().min(0, 'Display order cannot be negative.'),
  status: z.enum(['active', 'inactive']),
})

type SectorFormValues = z.infer<typeof sectorSchema>

type SectorFormProps = {
  mode: 'create' | 'edit'
  sectorId?: string
}

export default function SectorForm({ mode, sectorId }: SectorFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(mode === 'edit')
  const showLoader = useMinimumLoading(isLoading)

  const form = useForm<SectorFormValues>({
    resolver: zodResolver(sectorSchema) as Resolver<SectorFormValues>,
    defaultValues: {
      name: '',
      slug: '',
      description: '',
      iconUrl: '',
      displayOrder: 0,
      status: 'active',
    },
  })

  useEffect(() => {
    if (mode !== 'edit' || !sectorId) return
    const id = sectorId

    async function loadSector() {
      setIsLoading(true)
      try {
        const response = await getSector(id)
        const sector = response.data
        form.reset({
          name: sector.name,
          slug: sector.slug,
          description: sector.description || '',
          iconUrl: sector.icon_url || '',
          displayOrder: sector.display_order,
          status: sector.status,
        })
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Unable to load sector.'
        )
        router.push('/masters/sectors')
      } finally {
        setIsLoading(false)
      }
    }

    void loadSector()
  }, [form, mode, router, sectorId])

  async function onSubmit(values: SectorFormValues) {
    try {
      const payload = {
        name: values.name,
        slug: values.slug || undefined,
        description: values.description,
        iconUrl: values.iconUrl,
        displayOrder: values.displayOrder,
        status: values.status,
      }

      if (mode === 'create') {
        await createSector(payload)
        toast.success('Sector created successfully.')
      } else if (sectorId) {
        await updateSector(sectorId, payload)
        toast.success('Sector updated successfully.')
      }

      router.push('/masters/sectors')
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to save sector.'
      )
    }
  }

  if (showLoader) {
    return <PageLoader />
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{mode === 'create' ? 'Add Sector' : 'Edit Sector'}</CardTitle>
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
                    <Input placeholder="Exchange" {...field} />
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
                    <Input placeholder="exchange" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="iconUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Icon URL</FormLabel>
                  <FormControl>
                    <Input placeholder="https://..." {...field} />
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
                    <Textarea rows={4} placeholder="Sector description" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
          <CardFooter className="flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" asChild>
              <Link href="/masters/sectors">Cancel</Link>
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting
                ? mode === 'create'
                  ? 'Creating sector...'
                  : 'Saving changes...'
                : mode === 'create'
                  ? 'Create sector'
                  : 'Save changes'}
            </Button>
          </CardFooter>
        </form>
      </Form>
    </Card>
  )
}
