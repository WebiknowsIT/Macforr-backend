'use client'

import { useState } from 'react'
import { Megaphone, PlusCircle, Users2 } from 'lucide-react'
import { useRouter } from 'next/navigation'

import DataTable, { Column } from '@/components/DataTable'
import TableActionMenu from '@/components/TableActionMenu'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { announcements, type AnnouncementRecord } from '@/lib/announcement-data'

const audienceBadgeStyles: Record<AnnouncementRecord['audience'], string> = {
  corporate: 'bg-blue-100 text-blue-700',
  investor: 'bg-amber-100 text-amber-700',
  both: 'bg-emerald-100 text-emerald-700',
}

const statusBadgeStyles: Record<AnnouncementRecord['status'], string> = {
  active: 'bg-green-100 text-green-700',
  scheduled: 'bg-sky-100 text-sky-700',
  draft: 'bg-slate-100 text-slate-700',
}

export default function ManageAnnouncements() {
  const router = useRouter()
  const [announcementRows, setAnnouncementRows] = useState(announcements)
  const [announcementToDelete, setAnnouncementToDelete] = useState<string | null>(null)
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false)

  const stats = {
    total: announcementRows.length,
    active: announcementRows.filter((item) => item.status === 'active').length,
    bothAudience: announcementRows.filter((item) => item.audience === 'both').length,
    totalViews: announcementRows.reduce((sum, item) => sum + item.views, 0),
  }

  const handleDeleteAnnouncement = (id: string) => {
    setAnnouncementToDelete(id)
    setDeleteDialogOpen(true)
  }

  const confirmDelete = () => {
    if (!announcementToDelete) {
      return
    }

    setAnnouncementRows((currentRows) => currentRows.filter((row) => row.id !== announcementToDelete))
    setDeleteDialogOpen(false)
    setAnnouncementToDelete(null)
  }

  const columns: Column<AnnouncementRecord>[] = [
    {
      key: 'title',
      header: 'Announcement',
      render: (row) => (
        <div className="max-w-md">
          <p className="font-medium text-slate-900">{row.title}</p>
          <p className="mt-1 line-clamp-2 text-sm text-slate-500">{row.content}</p>
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => (
        <Badge variant="outline" className="capitalize">
          {row.category}
        </Badge>
      ),
    },
    {
      key: 'audience',
      header: 'For',
      render: (row) => (
        <Badge variant="secondary" className={`capitalize ${audienceBadgeStyles[row.audience]}`}>
          {row.audience}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge variant="secondary" className={`capitalize ${statusBadgeStyles[row.status]}`}>
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'publishedDate',
      header: 'Publish Date',
      render: (row) => <span className="text-sm text-slate-600">{row.publishedDate ?? 'Not published'}</span>,
    },
    {
      key: 'views',
      header: 'Views',
      render: (row) => <span className="font-medium text-slate-900">{row.views.toLocaleString('en-IN')}</span>,
    },
    {
      key: 'actions',
      header: 'Actions',
      sortable: false,
      searchable: false,
      render: (row) => (
        <TableActionMenu
          items={[
            {
              label: 'Edit',
              onSelect: () => router.push(`/manage-announcements/${row.id}/edit`),
            },
            {
              label: 'Delete',
              onSelect: () => handleDeleteAnnouncement(row.id),
              destructive: true,
              separatorBefore: true,
            },
          ]}
        />
      ),
    },
  ]

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Megaphone className="h-5 w-5 text-slate-900" />
              <div>
                <p className="text-sm text-slate-500">Total Announcements</p>
                <p className="text-2xl font-semibold text-slate-900">{stats.total}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Megaphone className="h-5 w-5 text-green-600" />
              <div>
                <p className="text-sm text-slate-500">Active</p>
                <p className="text-2xl font-semibold text-green-600">{stats.active}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <Users2 className="h-5 w-5 text-emerald-600" />
              <div>
                <p className="text-sm text-slate-500">For Both Audiences</p>
                <p className="text-2xl font-semibold text-emerald-600">{stats.bothAudience}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div>
              <p className="text-sm text-slate-500">Total Views</p>
              <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.totalViews.toLocaleString('en-IN')}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>All Announcements</CardTitle>
        </CardHeader>
        <CardContent>
          <DataTable
            data={announcementRows}
            columns={columns}
            searchPlaceholder="Search announcements..."
            primaryActionLabel="Add Announcement"
            primaryActionIcon={<PlusCircle className="h-4 w-4" />}
            onPrimaryActionClick={() => router.push('/manage-announcements/add')}
          />
        </CardContent>
      </Card>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Announcement</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this announcement? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} className="bg-red-600 hover:bg-red-700">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
