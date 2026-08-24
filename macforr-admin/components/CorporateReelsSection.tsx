'use client'

import { useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'

import { listReels } from '@/services/admin-api/reels'
import type { Reel } from '@/types/reels'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

type CorporateReelsSectionProps = {
  corporateId: string
  embedded?: boolean
}

export default function CorporateReelsSection({
  corporateId,
  embedded = false,
}: CorporateReelsSectionProps) {
  const [reels, setReels] = useState<Reel[]>([])
  const [isLoading, setIsLoading] = useState(true)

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

  const content = (
    <div className="space-y-4">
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
                {reel.description ? (
                  <p className="text-sm text-slate-600">{reel.description}</p>
                ) : null}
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
                  {reel.postedAgo ? (
                    <span className="text-xs text-slate-500">{reel.postedAgo}</span>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )

  if (embedded) {
    return (
      <div>
        <h3 className="mb-4 text-base font-semibold text-slate-900">Reels</h3>
        {content}
      </div>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Reels</CardTitle>
      </CardHeader>
      <CardContent>{content}</CardContent>
    </Card>
  )
}
