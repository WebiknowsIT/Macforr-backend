'use client'

import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useEffect, useMemo, useState } from 'react'
import { Check, ChevronDown, Search } from 'lucide-react'
import toast from 'react-hot-toast'

import { LoanLogoUploader } from '@/components/LoanLogoUploader'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { PageLoader } from '@/components/ui/page-loader'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { getLoan, updateLoan } from '@/services/admin-api/loans'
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

export default function EditLoanPage() {
  const params = useParams<{ id: string }>()
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [selectedIndustries, setSelectedIndustries] = useState<string[]>([])
  const [title, setTitle] = useState('')
  const [companyName, setCompanyName] = useState('')
  const [category, setCategory] = useState('')
  const [loanType, setLoanType] = useState('')
  const [maxFunding, setMaxFunding] = useState('')
  const [fundingText, setFundingText] = useState('')
  const [interestRate, setInterestRate] = useState('')
  const [tenureMonths, setTenureMonths] = useState('')
  const [minCibil, setMinCibil] = useState('')
  const [description, setDescription] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [status, setStatus] = useState<'active' | 'inactive' | 'draft'>('active')

  useEffect(() => {
    async function loadLoan() {
      setIsLoading(true)
      try {
        const response = await getLoan(params.id)
        const loan = response.data
        setTitle(loan.title || '')
        setCompanyName(loan.companyName || '')
        setCategory(loan.category || '')
        setLoanType(loan.loanType || '')
        setMaxFunding(loan.maxFunding != null ? String(loan.maxFunding) : '')
        setFundingText(loan.fundingText || '')
        setInterestRate(loan.interestRate != null ? String(loan.interestRate) : '')
        setTenureMonths(loan.tenureMonths != null ? String(loan.tenureMonths) : '')
        setMinCibil(loan.minCibil != null ? String(loan.minCibil) : '')
        setDescription(loan.description || '')
        setLogoUrl(loan.logoUrl || '')
        setSelectedIndustries(loan.industries || [])
        setStatus(
          loan.status === 'inactive' || loan.status === 'draft' ? loan.status : 'active'
        )
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Unable to load loan.')
        router.push('/loan-management')
      } finally {
        setIsLoading(false)
      }
    }

    if (params.id) {
      void loadLoan()
    }
  }, [params.id, router])

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()

    if (!title.trim() || !companyName.trim()) {
      toast.error('Title and company name are required.')
      return
    }

    setSubmitting(true)
    try {
      const response = await updateLoan(params.id, {
        title: title.trim(),
        companyName: companyName.trim(),
        category: category.trim() || undefined,
        loanType: loanType.trim() || undefined,
        maxFunding: maxFunding ? Number(maxFunding) : null,
        fundingText: fundingText.trim() || undefined,
        interestRate: interestRate ? Number(interestRate) : null,
        tenureMonths: tenureMonths ? Number(tenureMonths) : null,
        minCibil: minCibil ? Number(minCibil) : null,
        description: description.trim() || undefined,
        industries: selectedIndustries,
        logoUrl: logoUrl || '',
        status,
      })
      toast.success(response.message || 'Loan product updated successfully.')
      router.push(`/loan-management/${params.id}`)
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to update loan.')
    } finally {
      setSubmitting(false)
    }
  }

  if (isLoading) {
    return <PageLoader label="Loading loan product..." />
  }

  return (
    <div className="space-y-6">
      <Card className="border border-slate-200 shadow-sm">
        <CardHeader className="border-b border-slate-100 pb-2">
          <CardTitle className="text-xl font-semibold text-slate-900">
            Edit Loan Information
          </CardTitle>
        </CardHeader>
        <form onSubmit={(event) => void handleSubmit(event)}>
          <CardContent className="grid gap-5 pt-0 md:grid-cols-2">
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">Loan Title</Label>
              <Input
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">Company Name</Label>
              <Input
                value={companyName}
                onChange={(event) => setCompanyName(event.target.value)}
                required
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">Category</Label>
              <Input value={category} onChange={(event) => setCategory(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">Loan Type</Label>
              <Input value={loanType} onChange={(event) => setLoanType(event.target.value)} />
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
              <Label className="text-sm font-medium text-slate-700">Status</Label>
              <Select
                value={status}
                onValueChange={(value) =>
                  setStatus(value as 'active' | 'inactive' | 'draft')
                }
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">Max Funding</Label>
              <Input
                value={maxFunding}
                onChange={(event) => setMaxFunding(event.target.value)}
                type="number"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">Funding Text</Label>
              <Input
                value={fundingText}
                onChange={(event) => setFundingText(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">Interest Rate (%)</Label>
              <Input
                value={interestRate}
                onChange={(event) => setInterestRate(event.target.value)}
                type="number"
                step="0.01"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">Tenure (months)</Label>
              <Input
                value={tenureMonths}
                onChange={(event) => setTenureMonths(event.target.value)}
                type="number"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-sm font-medium text-slate-700">Minimum CIBIL</Label>
              <Input
                value={minCibil}
                onChange={(event) => setMinCibil(event.target.value)}
                type="number"
              />
            </div>
            <LoanLogoUploader value={logoUrl} onChange={setLogoUrl} disabled={submitting} />
            <div className="space-y-2 md:col-span-2">
              <Label className="text-sm font-medium text-slate-700">Description</Label>
              <Textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                className="min-h-32"
              />
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" asChild>
              <Link href={`/loan-management/${params.id}`}>Cancel</Link>
            </Button>
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'Saving...' : 'Save Changes'}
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
    if (!normalizedQuery) return options
    return options.filter((option) => option.toLowerCase().includes(normalizedQuery))
  }, [options, searchQuery])

  const triggerLabel = values.length === 0 ? 'Select industries' : values.join(', ')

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
              <p className="px-3 py-6 text-center text-sm text-slate-500">
                No industries found.
              </p>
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
                        isSelected && 'border-slate-900 bg-slate-900 text-white'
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
