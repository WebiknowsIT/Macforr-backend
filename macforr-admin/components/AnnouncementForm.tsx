'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ArrowLeft, Megaphone, Send } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import {
  announcements,
  type AnnouncementAudience,
  type AnnouncementCategory,
  type AnnouncementRecord,
  type AnnouncementStatus,
} from '@/lib/announcement-data'

type AnnouncementDraft = {
  title: string
  content: string
  category: AnnouncementCategory
  audience: AnnouncementAudience
  status: AnnouncementStatus
}

const emptyForm: AnnouncementDraft = {
  title: '',
  content: '',
  category: 'general',
  audience: 'both',
  status: 'draft',
}

type AnnouncementFormProps = {
  mode: 'create' | 'edit'
  announcement?: AnnouncementRecord
}

export default function AnnouncementForm({ mode, announcement }: AnnouncementFormProps) {
  const router = useRouter()
  const [form, setForm] = useState<AnnouncementDraft>(
    announcement
      ? {
          title: announcement.title,
          content: announcement.content,
          category: announcement.category,
          audience: announcement.audience,
          status: announcement.status,
        }
      : emptyForm
  )
  const [errors, setErrors] = useState<{ title?: string; content?: string }>({})

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    const nextErrors: typeof errors = {}

    if (!form.title.trim()) {
      nextErrors.title = 'Title is required.'
    }

    if (!form.content.trim()) {
      nextErrors.content = 'Announcement content is required.'
    }

    setErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) {
      return
    }

    router.push('/manage-announcements')
  }

  const activeLikeCount = announcements.filter((item) => item.status !== 'draft').length
  const pageTitle = mode === 'edit' ? 'Edit Announcement' : 'Create Announcement'
  const pageDescription =
    mode === 'edit'
      ? 'Update the message, target audience, and status before publishing changes.'
      : 'Publish updates for corporates, investors, or both audiences from one admin flow.'
  const submitLabel = mode === 'edit' ? 'Update Announcement' : 'Save Announcement'

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_360px]">
        <Card>
          <CardHeader>
            <CardTitle>Announcement Details</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-5" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="title">Title</Label>
                <Input
                  id="title"
                  placeholder="Enter announcement title"
                  value={form.title}
                  onChange={(event) => {
                    setForm((current) => ({ ...current, title: event.target.value }))
                    setErrors((current) => ({ ...current, title: undefined }))
                  }}
                />
                {errors.title ? <p className="text-sm text-red-600">{errors.title}</p> : null}
              </div>

              <div className="space-y-2">
                <Label htmlFor="content">Message</Label>
                <Textarea
                  id="content"
                  rows={7}
                  placeholder="Write the announcement message that should be shown in the app."
                  value={form.content}
                  onChange={(event) => {
                    setForm((current) => ({ ...current, content: event.target.value }))
                    setErrors((current) => ({ ...current, content: undefined }))
                  }}
                />
                {errors.content ? <p className="text-sm text-red-600">{errors.content}</p> : null}
              </div>

              <div className="grid gap-5 md:grid-cols-3">
                <div className="space-y-2">
                  <Label htmlFor="category">Category</Label>
                  <select
                    id="category"
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={form.category}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        category: event.target.value as AnnouncementCategory,
                      }))
                    }
                  >
                    <option value="general">General</option>
                    <option value="finance">Finance</option>
                    <option value="compliance">Compliance</option>
                    <option value="product">Product</option>
                    <option value="system">System</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="audience">Audience</Label>
                  <select
                    id="audience"
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={form.audience}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        audience: event.target.value as AnnouncementAudience,
                      }))
                    }
                  >
                    <option value="corporate">Corporate</option>
                    <option value="investor">Investor</option>
                    <option value="both">Both</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="status">Status</Label>
                  <select
                    id="status"
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={form.status}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        status: event.target.value as AnnouncementStatus,
                      }))
                    }
                  >
                    <option value="draft">Draft</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="active">Active</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <Button type="submit" variant="primary">
                  <Send className="h-4 w-4" />
                  {submitLabel}
                </Button>
                <Button type="button" variant="outline" onClick={() => router.push('/manage-announcements')}>
                  Cancel
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="border-slate-200 bg-slate-950 text-white">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-white">
              <Megaphone className="h-5 w-5" />
              Audience Preview
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Audience</p>
              <p className="mt-2 text-lg font-semibold capitalize">{form.audience}</p>
              <p className="mt-1 text-sm text-slate-300">
                {form.audience === 'both'
                  ? 'This announcement will be visible to both corporates and investors.'
                  : `This announcement is targeted only to ${form.audience}s.`}
              </p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
              <p className="text-xs uppercase tracking-[0.24em] text-slate-400">Preview</p>
              <p className="mt-2 text-lg font-semibold">{form.title || 'Announcement title'}</p>
              <p className="mt-3 text-sm leading-6 text-slate-300">
                {form.content || 'Your announcement message preview will appear here as you type.'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
