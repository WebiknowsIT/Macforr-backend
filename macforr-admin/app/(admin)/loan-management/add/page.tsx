'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useMemo, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import toast from 'react-hot-toast'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

const industryOptions = [
  'Retail Banking',
  'Consumer Finance',
  'MSME Finance',
  'Business Lending',
  'Education Finance',
  'Housing Finance',
  'Vehicle Finance',
  'Healthcare Finance',
] as const

export default function AddLoanPage() {
  const router = useRouter()
  const [submitting, setSubmitting] = useState(false)
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSubmitting(true)
    await new Promise((resolve) => setTimeout(resolve, 700))
    toast.success('Loan product created locally.')
    router.push('/loan-management')
  }

  return (
    <div className="space-y-6">
      <Card className="border border-slate-200 shadow-sm">
        <CardHeader className="border-b border-slate-100 pb-2">
          <CardTitle className="text-xl font-semibold text-slate-900">Loan Information</CardTitle>
        </CardHeader>
        <form onSubmit={handleSubmit}>
          <CardContent className="grid gap-5 pt-0 md:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">Loan Title</Label>
              <Input placeholder="Personal Loan Prime" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">Category</Label>
              <Input placeholder="Personal Loan" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">Industry</Label>
              <IndustryMultiSelect
                options={[...industryOptions]}
                values={selectedIndustries}
                onChange={setSelectedIndustries}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">Amount Range</Label>
              <Input placeholder="Rs 1L - Rs 8L" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">Interest Rate</Label>
              <Input placeholder="10.5% - 13%" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">Tenure</Label>
              <Input placeholder="12 to 48 months" />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">Minimum CIBIL</Label>
              <Input placeholder="700" type="number" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label className="text-sm font-medium text-slate-700">Description</Label>
              <Textarea
                placeholder="Describe the target borrower, approval criteria, and loan use cases..."
                className="min-h-32"
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" asChild>
              <Link href="/loan-management">Cancel</Link>
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Creating...' : 'Create Loan'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}

function IndustryMultiSelect({
  options,
  values,
  onChange,
}: {
  options: string[]
  values: string[]
  onChange: (values: string[]) => void
}) {
  const [open, setOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')

  const filteredOptions = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase()

    if (!normalizedQuery) {
      return options
    }

    return options.filter((option) => option.toLowerCase().includes(normalizedQuery))
  }, [options, searchQuery])

  const triggerLabel =
    values.length === 0 ? 'Select industries' : values.join(', ')

  const toggleValue = (value: string) => {
    if (values.includes(value)) {
      onChange(values.filter((currentValue) => currentValue !== value))
      return
    }

    onChange([...values, value])
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className="h-12 w-full justify-between rounded-xl border-slate-200 bg-white px-4 text-left text-sm font-normal text-slate-700 hover:bg-white hover:text-slate-900"
        >
          <span className="truncate">{triggerLabel}</span>
          <ChevronDown className="h-4 w-4 text-slate-400" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        sideOffset={8}
        className="w-[var(--radix-popover-trigger-width)] rounded-2xl border border-slate-200 bg-white p-0 shadow-xl"
      >
        <div className="rounded-2xl bg-white">
          <div className="border-b border-slate-200 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search industries..."
                className="h-10 border-slate-200 bg-white pl-9"
              />
            </div>
          </div>
          <div className="scrollbar-visible max-h-64 space-y-1 overflow-y-auto p-2">
            {filteredOptions.length === 0 ? (
              <p className="px-3 py-6 text-center text-sm text-slate-500">No industries found.</p>
            ) : (
              filteredOptions.map((option) => {
                const isSelected = values.includes(option)

                return (
                  <button
                    key={option}
                    type="button"
                    onClick={() => toggleValue(option)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-3 text-left text-sm text-slate-800 transition hover:bg-slate-100"
                  >
                    <span
                      className={cn(
                        'flex size-5 items-center justify-center rounded-md border border-slate-300 bg-white',
                        isSelected && 'border-slate-900 bg-slate-900 text-white',
                      )}
                    >
                      {isSelected ? <Check className="h-3.5 w-3.5" /> : null}
                    </span>
                    <span>{option}</span>
                  </button>
                )
              })
            )}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  )
}
