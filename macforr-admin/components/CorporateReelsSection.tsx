'use client'

import { useCallback, useEffect, useState } from 'react'
import { Pencil, PlusCircle, Trash2 } from 'lucide-react'
import toast from 'react-hot-toast'

import {
  createReel,
  deleteReel,
  listReels,
  updateReel,
} from '@/services/admin-api/reels'
import type { Reel } from '@/types/reels'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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

type CorporateReelsSectionProps = {
  corporateId: string
}

type ReelDraft = {
  id?: number
  videoUri: string
  sponsored: boolean
  status: 'active' | 'inactive'
}

const emptyDraft: ReelDraft = {
  videoUri: '',
  sponsored: false,
  status: 'active',
}

export default function CorporateReelsSection({
  corporateId,
}: CorporateReelsSectionProps) {
  const [reels, setReels] = useState<Reel[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [draft, setDraft] = useState<ReelDraft>(emptyDraft)
  const [isFormOpen, setIsFormOpen] = useState(false)
  const [reelToDelete, setReelToDelete] = useState<Reel | null>(null)

  const loadReels = useCallback(async () => {
    setIsLoading(true)
    try {
      const response = await listReels({
        corporateId: Number(corporateId),
        page: 1,
      })
      setReels(response.data.items)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to fetch reels.')
    } finally {
      setIsLoading(false)
    }
  }, [corporateId])

  useEffect(() => {
    void loadReels()
  }, [loadReels])

  const openCreateForm = () => {
    setDraft(emptyDraft)
    setIsFormOpen(true)
  }

  const openEditForm = (reel: Reel) => {
    setDraft({
      id: reel.id,
      videoUri: reel.videoUri || '',
      sponsored: Boolean(reel.sponsored),
      status: reel.status,
    })
    setIsFormOpen(true)
  }

  const closeForm = () => {
    setDraft(emptyDraft)
    setIsFormOpen(false)
  }

  const saveReel = async () => {
    const videoUri = draft.videoUri.trim()
    if (!videoUri) {
      toast.error('Video URL is required.')
      return
    }

    setIsSaving(true)
    try {
      const payload = {
        corporateId: Number(corporateId),
        videoUri,
        sponsored: draft.sponsored,
        status: draft.status,
      }

      if (draft.id) {
        await updateReel(String(draft.id), payload)
        toast.success('Reel updated successfully.')
      } else {
        await createReel(payload)
        toast.success('Reel created successfully.')
      }

      closeForm()
      await loadReels()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to save reel.')
    } finally {
      setIsSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!reelToDelete) return

    try {
      await deleteReel(String(reelToDelete.id))
      toast.success('Reel deleted successfully.')
      setReelToDelete(null)
      await loadReels()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to delete reel.')
    }
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <CardTitle>Reels</CardTitle>
          <Button type="button" variant="outline" size="sm" onClick={openCreateForm}>
            <PlusCircle className="mr-2 h-4 w-4" />
            Add Reel
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {isFormOpen ? (
            <div className="grid gap-4 rounded-xl border border-slate-200 p-4 md:grid-cols-2">
              <div className="space-y-2 md:col-span-2">
                <Label className="font-bold">Video URL</Label>
                <Input
                  value={draft.videoUri}
                  onChange={(event) =>
                    setDraft((current) => ({
                      ...current,
                      videoUri: event.target.value,
                    }))
                  }
                  placeholder="https://lorem.video/720p"
                />
              </div>
              <div className="space-y-2">
                <Label className="font-bold">Status</Label>
                <Select
                  value={draft.status}
                  onValueChange={(value: 'active' | 'inactive') =>
                    setDraft((current) => ({ ...current, status: value }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-3">
                <Checkbox
                  checked={draft.sponsored}
                  onCheckedChange={(checked) =>
                    setDraft((current) => ({
                      ...current,
                      sponsored: Boolean(checked),
                    }))
                  }
                />
                <Label className="font-normal">Sponsored reel</Label>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:justify-end md:col-span-2">
                <Button type="button" variant="outline" onClick={closeForm}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  disabled={isSaving}
                  onClick={() => void saveReel()}
                >
                  {isSaving
                    ? draft.id
                      ? 'Saving reel...'
                      : 'Creating reel...'
                    : draft.id
                      ? 'Save reel'
                      : 'Create reel'}
                </Button>
              </div>
            </div>
          ) : null}

          {isLoading ? (
            <p className="text-sm text-slate-500">Loading reels...</p>
          ) : reels.length === 0 ? (
            <p className="text-sm text-slate-500">No reels added for this corporate yet.</p>
          ) : (
            <div className="space-y-3">
              {reels.map((reel) => (
                <div
                  key={reel.id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <p className="break-all text-sm font-medium text-slate-900">
                      {reel.videoUri}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        className={
                          reel.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-600'
                        }
                      >
                        {reel.status}
                      </Badge>
                      <Badge
                        className={
                          reel.sponsored
                            ? 'bg-amber-50 text-amber-700'
                            : 'bg-slate-100 text-slate-600'
                        }
                      >
                        {reel.sponsored ? 'Sponsored' : 'Organic'}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditForm(reel)}
                    >
                      <Pencil className="mr-2 h-4 w-4" />
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setReelToDelete(reel)}
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <AlertDialog
        open={Boolean(reelToDelete)}
        onOpenChange={(open) => {
          if (!open) setReelToDelete(null)
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete reel?</AlertDialogTitle>
            <AlertDialogDescription>
              This will deactivate the selected reel for this corporate.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void confirmDelete()}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
