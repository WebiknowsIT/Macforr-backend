'use client'

import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, type Resolver } from 'react-hook-form'
import toast from 'react-hot-toast'
import { z } from 'zod'

import { createInsight, getInsight, updateInsight } from '@/services/admin-api/insights'
import { listUnlistedShares } from '@/services/admin-api/unlisted-shares'
import { listCompanyOptions } from '@/services/admin-api/companies'
import type { UnlistedShare, CompanyOption } from '@/types/unlisted-shares'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { PageLoader } from '@/components/ui/page-loader'
import { useMinimumLoading } from '@/hooks/use-minimum-loading'

const formSchema = z.object({
  companyId: z.string().optional(),
  unlistedShareId: z.string().optional(),
  title: z.string().trim().min(3, 'Title is required.'),
  summary: z.string().trim().optional(),
  content: z.string().trim().optional(),
  articleUrl: z.string().trim().optional(),
  thumbnailUrl: z.string().trim().optional(),
  status: z.enum(['draft', 'published']),
  isFeatured: z.enum(['no', 'yes']),
  publishedAt: z.string().optional(),
})

type FormValues = z.infer<typeof formSchema>

type InsightFormProps = {
  mode: 'create' | 'edit'
  insightId?: string
}

export default function InsightForm({ mode, insightId }: InsightFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(mode === 'edit')
  const showLoader = useMinimumLoading(isLoading)
  const [companies, setCompanies] = useState<CompanyOption[]>([])
  const [unlistedShares, setUnlistedShares] = useState<UnlistedShare[]>([])

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      companyId: '',
      unlistedShareId: '',
      title: '',
      summary: '',
      content: '',
      articleUrl: '',
      thumbnailUrl: '',
      status: 'draft',
      isFeatured: 'no',
      publishedAt: '',
    },
  })

  useEffect(() => {
    async function preloadOptions() {
      try {
        const [companyRes, shareRes] = await Promise.all([
          listCompanyOptions(),
          listUnlistedShares({ page: 1, type: 'unlisted_share' }),
        ])
        setCompanies(companyRes.data)
        setUnlistedShares(shareRes.data.items)
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Unable to load insight options.'
        )
      }
    }
    void preloadOptions()
  }, [])

  useEffect(() => {
    if (mode !== 'edit' || !insightId) return
    const id = insightId

    async function loadInsight() {
      setIsLoading(true)
      try {
        const response = await getInsight(id)
        const insight = response.data
        form.reset({
          companyId: insight.companyId ? String(insight.companyId) : '',
          unlistedShareId: insight.unlistedShareId ? String(insight.unlistedShareId) : '',
          title: insight.title,
          summary: insight.summary || '',
          content: insight.content || '',
          articleUrl: insight.articleUrl || '',
          thumbnailUrl: insight.thumbnailUrl || '',
          status: insight.status,
          isFeatured: insight.isFeatured ? 'yes' : 'no',
          publishedAt: insight.publishedAt
            ? new Date(insight.publishedAt).toISOString().slice(0, 16)
            : '',
        })
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Unable to load insight.')
        router.push('/insights')
      } finally {
        setIsLoading(false)
      }
    }

    void loadInsight()
  }, [form, insightId, mode, router])

  const selectedCompanyId = form.watch('companyId')
  const filteredUnlistedShares = useMemo(
    () =>
      selectedCompanyId
        ? unlistedShares.filter(
            (share) => String(share.companyId || '') === selectedCompanyId
          )
        : unlistedShares,
    [unlistedShares, selectedCompanyId]
  )

  async function onSubmit(values: FormValues) {
    const payload = {
      companyId: values.companyId ? Number(values.companyId) : null,
      unlistedShareId: values.unlistedShareId ? Number(values.unlistedShareId) : null,
      title: values.title,
      summary: values.summary || undefined,
      content: values.content || undefined,
      articleUrl: values.articleUrl || undefined,
      thumbnailUrl: values.thumbnailUrl || undefined,
      status: values.status,
      isFeatured: values.isFeatured === 'yes',
      publishedAt: values.publishedAt || null,
    }

    try {
      if (mode === 'create') {
        await createInsight(payload)
        toast.success('Insight created successfully.')
      } else if (insightId) {
        await updateInsight(insightId, payload)
        toast.success('Insight updated successfully.')
      }
      router.push('/insights')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to save insight.')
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
            <CardTitle>{mode === 'create' ? 'Add Insight' : 'Edit Insight'}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <FormField
              control={form.control}
              name="title"
              render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel>Title</FormLabel>
                  <FormControl>
                    <Input placeholder="NSE valuation outlook for FY25" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="companyId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Company</FormLabel>
                  <Select
                    onValueChange={(value) => field.onChange(value === 'none' ? '' : value)}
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
              name="unlistedShareId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Unlisted Share</FormLabel>
                  <Select
                    onValueChange={(value) => field.onChange(value === 'none' ? '' : value)}
                    value={field.value || 'none'}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select unlisted share" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {filteredUnlistedShares.map((share) => (
                        <SelectItem key={share.id} value={String(share.id)}>
                          {share.name}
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
                      <SelectItem value="draft">Draft</SelectItem>
                      <SelectItem value="published">Published</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="isFeatured"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Featured</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="no">No</SelectItem>
                      <SelectItem value="yes">Yes</SelectItem>
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="publishedAt"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Published at</FormLabel>
                  <FormControl>
                    <Input type="datetime-local" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="articleUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Article URL</FormLabel>
                  <FormControl>
                    <Input placeholder="https://example.com/article" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="thumbnailUrl"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Thumbnail URL</FormLabel>
                  <FormControl>
                    <Input placeholder="https://example.com/image.png" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="summary"
              render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel>Summary</FormLabel>
                  <FormControl>
                    <Textarea rows={3} placeholder="Short summary shown in cards." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="content"
              render={({ field }) => (
                <FormItem className="md:col-span-2">
                  <FormLabel>Content</FormLabel>
                  <FormControl>
                    <Textarea rows={8} placeholder="Detailed insight content." {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </CardContent>
          <CardFooter className="flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" asChild>
              <Link href="/insights">Cancel</Link>
            </Button>
            <Button type="submit" variant="primary" disabled={form.formState.isSubmitting}>
              {mode === 'create' ? 'Create Insight' : 'Save Changes'}
            </Button>
          </CardFooter>
        </Card>
      </form>
    </Form>
  )
}
