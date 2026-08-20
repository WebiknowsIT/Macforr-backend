'use client'

import Link from 'next/link'
import { Pencil } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { resolveUploadUrl } from '@/lib/resolve-upload-url'

type InvestorLogoBadgeProps = {
  investorId: string
  logoUrl?: string | null
  fallbackName: string
}

/** Shows investor logo from API (`/api/uploads/...`) and link to edit. */
export function InvestorLogoBadge({
  investorId,
  logoUrl,
  fallbackName,
}: InvestorLogoBadgeProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={resolveUploadUrl(logoUrl)}
          alt={`${fallbackName} logo`}
          className="h-14 w-14 rounded-2xl border border-white/20 bg-white object-cover"
        />
      ) : null}
      <Button
        asChild
        variant="outline"
        size="sm"
        className="border-white/20 bg-white/10 text-white hover:bg-white/20"
      >
        <Link href={`/investors/${investorId}/edit`}>
          <Pencil className="mr-2 h-4 w-4" />
          Edit logo
        </Link>
      </Button>
    </div>
  )
}
