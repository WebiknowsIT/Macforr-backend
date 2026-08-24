'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { zodResolver } from '@hookform/resolvers/zod'
import { useForm, type Resolver } from 'react-hook-form'
import toast from 'react-hot-toast'
import { z } from 'zod'

import { Upload, X } from 'lucide-react'

import {
  createCorporateCard,
  getCorporateCard,
  updateCorporateCard,
  uploadCorporateCardImage,
} from '@/services/admin-api/corporate-cards'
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
  FormDescription,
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
import { Checkbox } from '@/components/ui/checkbox'
import { resolveUploadUrl } from '@/lib/resolve-upload-url'

const corporateCardSchema = z.object({
  bank: z.string().trim().min(2, 'Bank name is required.'),
  subtitle: z.string().trim().min(2, 'Card name is required.'),
  logoUrl: z.string().trim().optional(),
  cardImageUrl: z.string().trim().optional(),
  logoText: z.string().trim().optional(),
  network: z.string().trim().optional(),
  creditLimit: z.string().trim().optional(),
  joiningFee: z.string().trim().optional(),
  annualFee: z.string().trim().optional(),
  employeeCards: z.string().trim().optional(),
  rewards: z.string().trim().optional(),
  travelBenefits: z.string().trim().optional(),
  loungeAccess: z.string().trim().optional(),
  expenseControls: z.string().trim().optional(),
  reportingDashboard: z.string().trim().optional(),
  intlBanking: z.string().trim().optional(),
  recommended: z.boolean(),
  bestFor: z.string().trim().optional(),
  keyBenefits: z.string().trim().optional(),
  // Features tab
  featureVirtualCards: z.string().trim().optional(),
  featureSpendingControls: z.string().trim().optional(),
  featureApprovalWorkflow: z.string().trim().optional(),
  featureExpenseAnalytics: z.string().trim().optional(),
  // Rewards & benefits
  rewardCashback: z.string().trim().optional(),
  rewardTravelBenefits: z.string().trim().optional(),
  rewardFuelBenefits: z.string().trim().optional(),
  rewardBusinessOffers: z.string().trim().optional(),
  rewardPoints: z.string().trim().optional(),
  // Charges & fees
  chargeJoiningFee: z.string().trim().optional(),
  chargeAnnualFee: z.string().trim().optional(),
  chargeForeignTxnFee: z.string().trim().optional(),
  chargeLateFee: z.string().trim().optional(),
  termsUrl: z.string().trim().optional(),
  eligibility: z.string().trim().optional(),
  documents: z.string().trim().optional(),
  documentsNote: z.string().trim().optional(),
  status: z.enum(['active', 'inactive', 'draft']),
  displayOrder: z.coerce.number().min(0, 'Display order cannot be negative.'),
})

type CorporateCardFormValues = z.infer<typeof corporateCardSchema>

type CorporateCardFormProps = {
  mode: 'create' | 'edit'
  cardId?: string
}

function parseLines(value?: string) {
  if (!value) return []
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

function stringifyLines(items?: string[]) {
  return (items || []).join('\n')
}

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="mb-4 border-b border-slate-100 pb-2 text-sm font-semibold text-slate-900">
      {children}
    </h3>
  )
}

function ImageUploadField({
  label,
  description,
  value,
  onChange,
  disabled,
}: {
  label: string
  description?: string
  value?: string
  onChange: (url: string) => void
  disabled?: boolean
}) {
  const [isUploading, setIsUploading] = useState(false)
  const inputId = label.toLowerCase().replace(/\s+/g, '-')

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/')) {
      toast.error('Please select an image file.')
      return
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image must be 5MB or smaller.')
      return
    }

    setIsUploading(true)
    try {
      const response = await uploadCorporateCardImage(file)
      onChange(response.data.path || response.data.url)
      toast.success('Image uploaded.')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Unable to upload image.')
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <FormItem>
      <FormLabel>{label}</FormLabel>
      <div className="space-y-3">
        {value ? (
          <div className="relative inline-flex overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={resolveUploadUrl(value)}
              alt={label}
              className="h-28 w-auto max-w-full object-contain"
            />            <button
              type="button"
              className="absolute right-2 top-2 rounded-full bg-white/90 p-1 text-slate-600 shadow hover:text-red-600"
              onClick={() => onChange('')}
              disabled={disabled || isUploading}
              aria-label={`Remove ${label}`}
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : (
          <div className="flex h-28 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50 text-sm text-slate-400">
            No image uploaded
          </div>
        )}

        <div className="flex items-center gap-3">
          <label
            htmlFor={inputId}
            className={`inline-flex h-10 cursor-pointer items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 ${
              disabled || isUploading ? 'pointer-events-none opacity-50' : ''
            }`}
          >
            <Upload className="mr-2 h-4 w-4" />
            {isUploading ? 'Uploading...' : value ? 'Replace image' : 'Upload image'}
          </label>
          <input
            id={inputId}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
            className="sr-only"
            disabled={disabled || isUploading}
            onChange={(event) => void handleFileChange(event)}
          />
        </div>
      </div>
      {description ? <FormDescription>{description}</FormDescription> : null}
      <FormMessage />
    </FormItem>
  )
}

export default function CorporateCardForm({ mode, cardId }: CorporateCardFormProps) {
  const router = useRouter()
  const [isLoading, setIsLoading] = useState(mode === 'edit')
  const showLoader = useMinimumLoading(isLoading)

  const form = useForm<CorporateCardFormValues>({
    resolver: zodResolver(corporateCardSchema) as Resolver<CorporateCardFormValues>,
    defaultValues: {
      bank: '',
      subtitle: '',
      logoUrl: '',
      cardImageUrl: '',
      logoText: '',
      network: '',
      creditLimit: '',
      joiningFee: '',
      annualFee: '',
      employeeCards: '',
      rewards: '',
      travelBenefits: '',
      loungeAccess: '',
      expenseControls: '',
      reportingDashboard: '',
      intlBanking: '',
      recommended: false,
      bestFor: '',
      keyBenefits: '',
      featureVirtualCards: '',
      featureSpendingControls: '',
      featureApprovalWorkflow: '',
      featureExpenseAnalytics: '',
      rewardCashback: '',
      rewardTravelBenefits: '',
      rewardFuelBenefits: '',
      rewardBusinessOffers: '',
      rewardPoints: '',
      chargeJoiningFee: '',
      chargeAnnualFee: '',
      chargeForeignTxnFee: '',
      chargeLateFee: '',
      termsUrl: '',
      eligibility: '',
      documents: '',
      documentsNote: 'Additional Documents may be requested during assessment.',
      status: 'active',
      displayOrder: 0,
    },
  })

  useEffect(() => {
    if (mode !== 'edit' || !cardId) return
    const id = cardId

    async function loadCard() {
      setIsLoading(true)
      try {
        const response = await getCorporateCard(id)
        const card = response.data
        const features = card.features || {}
        const rewardsBenefits = card.rewardsBenefits || {}
        const chargesFees = card.chargesFees || {}

        form.reset({
          bank: card.bank,
          subtitle: card.subtitle,
          logoUrl: card.logoUrl || '',
          cardImageUrl: card.cardImageUrl || '',
          logoText: card.logoText || '',
          network: card.network || '',
          creditLimit: card.creditLimit || '',
          joiningFee: card.joiningFee || '',
          annualFee: card.annualFee || '',
          employeeCards: card.employeeCards || '',
          rewards: card.rewards || '',
          travelBenefits: card.travelBenefits || '',
          loungeAccess: card.loungeAccess || '',
          expenseControls: card.expenseControls || '',
          reportingDashboard: card.reportingDashboard || '',
          intlBanking: card.intlBanking || '',
          recommended: card.recommended,
          bestFor: stringifyLines(card.bestFor),
          keyBenefits: stringifyLines(card.keyBenefits || card.quickBenefits),
          featureVirtualCards: features.virtualCards || '',
          featureSpendingControls: features.spendingControls || '',
          featureApprovalWorkflow: features.approvalWorkflow || '',
          featureExpenseAnalytics: features.expenseAnalytics || '',
          rewardCashback: rewardsBenefits.cashback || '',
          rewardTravelBenefits: rewardsBenefits.travelBenefits || '',
          rewardFuelBenefits: rewardsBenefits.fuelBenefits || '',
          rewardBusinessOffers: rewardsBenefits.businessOffers || '',
          rewardPoints: rewardsBenefits.rewardPoints || '',
          chargeJoiningFee: chargesFees.joiningFee || '',
          chargeAnnualFee: chargesFees.annualFee || '',
          chargeForeignTxnFee: chargesFees.foreignTxnFee || '',
          chargeLateFee: chargesFees.lateFee || '',
          termsUrl: card.termsUrl || chargesFees.termsUrl || '',
          eligibility: stringifyLines(card.eligibility),
          documents: stringifyLines(card.documents),
          documentsNote:
            card.documentsNote ||
            'Additional Documents may be requested during assessment.',
          status: card.status,
          displayOrder: card.displayOrder,
        })
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : 'Unable to load corporate card.'
        )
        router.push('/corporate-cards')
      } finally {
        setIsLoading(false)
      }
    }

    void loadCard()
  }, [cardId, form, mode, router])

  async function onSubmit(values: CorporateCardFormValues) {
    try {
      const payload = {
        bank: values.bank,
        subtitle: values.subtitle,
        logoUrl: values.logoUrl || undefined,
        cardImageUrl: values.cardImageUrl || undefined,
        logoText: values.logoText || undefined,
        network: values.network || undefined,
        creditLimit: values.creditLimit || undefined,
        joiningFee: values.joiningFee || undefined,
        annualFee: values.annualFee || undefined,
        employeeCards: values.employeeCards || undefined,
        rewards: values.rewards || undefined,
        travelBenefits: values.travelBenefits || undefined,
        loungeAccess: values.loungeAccess || undefined,
        expenseControls: values.expenseControls || undefined,
        reportingDashboard: values.reportingDashboard || undefined,
        intlBanking: values.intlBanking || undefined,
        recommended: values.recommended,
        bestFor: parseLines(values.bestFor),
        keyBenefits: parseLines(values.keyBenefits),
        features: {
          virtualCards: values.featureVirtualCards || '',
          spendingControls: values.featureSpendingControls || '',
          approvalWorkflow: values.featureApprovalWorkflow || '',
          expenseAnalytics: values.featureExpenseAnalytics || '',
        },
        rewardsBenefits: {
          cashback: values.rewardCashback || '',
          travelBenefits: values.rewardTravelBenefits || '',
          fuelBenefits: values.rewardFuelBenefits || '',
          businessOffers: values.rewardBusinessOffers || '',
          rewardPoints: values.rewardPoints || '',
        },
        chargesFees: {
          joiningFee: values.chargeJoiningFee || values.joiningFee || '',
          annualFee: values.chargeAnnualFee || values.annualFee || '',
          foreignTxnFee: values.chargeForeignTxnFee || '',
          lateFee: values.chargeLateFee || '',
          termsUrl: values.termsUrl || '',
        },
        eligibility: parseLines(values.eligibility),
        documents: parseLines(values.documents),
        documentsNote: values.documentsNote || undefined,
        termsUrl: values.termsUrl || undefined,
        status: values.status,
        displayOrder: values.displayOrder,
      }

      if (mode === 'create') {
        await createCorporateCard(payload)
        toast.success('Corporate card created successfully.')
      } else if (cardId) {
        await updateCorporateCard(cardId, payload)
        toast.success('Corporate card updated successfully.')
      }

      router.push('/corporate-cards')
    } catch (error) {
      toast.error(
        error instanceof Error ? error.message : 'Unable to save corporate card.'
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
          {mode === 'create' ? 'Add Corporate Card' : 'Edit Corporate Card'}
        </CardTitle>
      </CardHeader>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)}>
          <CardContent className="space-y-8">
            {/* Basic info + images — listing card header */}
            <div>
              <SectionTitle>Basic info</SectionTitle>
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="bank"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Bank name</FormLabel>
                      <FormControl>
                        <Input placeholder="HDFC Bank" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="subtitle"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Card name</FormLabel>
                      <FormControl>
                        <Input placeholder="BizPower Corporate Card" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="logoUrl"
                  render={({ field }) => (
                    <ImageUploadField
                      label="Bank logo image"
                      description="Shown next to bank name on listing & details."
                      value={field.value}
                      onChange={field.onChange}
                      disabled={form.formState.isSubmitting}
                    />
                  )}
                />
                <FormField
                  control={form.control}
                  name="cardImageUrl"
                  render={({ field }) => (
                    <ImageUploadField
                      label="Card face image"
                      description="Card visual shown on listing."
                      value={field.value}
                      onChange={field.onChange}
                      disabled={form.formState.isSubmitting}
                    />
                  )}
                />
                <FormField
                  control={form.control}
                  name="logoText"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Logo fallback text</FormLabel>
                      <FormControl>
                        <Input placeholder="HDFC" {...field} />
                      </FormControl>
                      <FormDescription>Used if logo image is missing.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="network"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Network</FormLabel>
                      <FormControl>
                        <Input placeholder="VISA" {...field} />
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
                          <SelectItem value="draft">Draft</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="recommended"
                  render={({ field }) => (
                    <FormItem className="flex items-center gap-3 space-y-0 md:col-span-2">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={(checked) => field.onChange(checked === true)}
                        />
                      </FormControl>
                      <FormLabel className="font-normal">
                        Show &quot;Recommended&quot; badge
                      </FormLabel>
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Listing card grid: Credit Limit / Joining Fee / Employee Cards / Rewards */}
            <div>
              <SectionTitle>Listing highlights (card preview)</SectionTitle>
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="creditLimit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Credit limit</FormLabel>
                      <FormControl>
                        <Input placeholder="₹10 Lakhs" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="joiningFee"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Joining fee</FormLabel>
                      <FormControl>
                        <Input placeholder="₹0" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="employeeCards"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Employee cards</FormLabel>
                      <FormControl>
                        <Input placeholder="Unlimited" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="rewards"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Rewards</FormLabel>
                      <FormControl>
                        <Input placeholder="2% Cashback" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="annualFee"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Annual fee</FormLabel>
                      <FormControl>
                        <Input placeholder="₹0" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="travelBenefits"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Travel benefits (summary)</FormLabel>
                      <FormControl>
                        <Input placeholder="Basic" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="loungeAccess"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Lounge access</FormLabel>
                      <FormControl>
                        <Input placeholder="No" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="expenseControls"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Expense controls</FormLabel>
                      <FormControl>
                        <Input placeholder="Yes" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="reportingDashboard"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Reporting dashboard</FormLabel>
                      <FormControl>
                        <Input placeholder="Yes" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="intlBanking"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>International banking</FormLabel>
                      <FormControl>
                        <Input placeholder="Available" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Card details → Key Benefits */}
            <div>
              <SectionTitle>Card details — Key Benefits</SectionTitle>
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="bestFor"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Best for (listing chips)</FormLabel>
                      <FormControl>
                        <Textarea
                          rows={4}
                          placeholder={'Team Expenses\nVendor Payments\nBusiness Travel'}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>One item per line.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="keyBenefits"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Why businesses choose this card</FormLabel>
                      <FormControl>
                        <Textarea
                          rows={5}
                          placeholder={
                            'Expense Management Dashboard\nEmployee Spending Controls\nVendor Payments\nBusiness Rewards\nReal-time Expense Tracking'
                          }
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>
                        Key Benefits tab checklist — one item per line.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Card details → Features */}
            <div>
              <SectionTitle>Card details — Features</SectionTitle>
              <p className="mb-4 text-xs text-slate-500">
                Credit Limit and Employee Cards come from Listing highlights above. These
                values are also returned inside <code>features</code> on the detail API.
              </p>
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="featureVirtualCards"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Virtual cards</FormLabel>
                      <FormControl>
                        <Input placeholder="Available" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="featureSpendingControls"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Spending controls</FormLabel>
                      <FormControl>
                        <Input placeholder="Available" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="featureApprovalWorkflow"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Approval workflow</FormLabel>
                      <FormControl>
                        <Input placeholder="Supported" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="featureExpenseAnalytics"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Expense analytics</FormLabel>
                      <FormControl>
                        <Input placeholder="Included" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Rewards & benefits detail */}
            <div>
              <SectionTitle>Card details — Rewards & Benefits</SectionTitle>
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="rewardCashback"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Cashback</FormLabel>
                      <FormControl>
                        <Input placeholder="2% on eligible spends" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="rewardTravelBenefits"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Travel benefits</FormLabel>
                      <FormControl>
                        <Input placeholder="Airport Lounge Access" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="rewardFuelBenefits"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Fuel benefits</FormLabel>
                      <FormControl>
                        <Input placeholder="Available" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="rewardBusinessOffers"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Business offers</FormLabel>
                      <FormControl>
                        <Input placeholder="Partner Discounts" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="rewardPoints"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Reward points</FormLabel>
                      <FormControl>
                        <Input placeholder="Earn on every business transaction" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Charges & Fees tab */}
            <div>
              <SectionTitle>Card details — Charges & Fees</SectionTitle>
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="chargeJoiningFee"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Joining fee</FormLabel>
                      <FormControl>
                        <Input placeholder="₹0" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="chargeAnnualFee"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Annual fee</FormLabel>
                      <FormControl>
                        <Input placeholder="₹0" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="chargeForeignTxnFee"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Foreign transaction fee</FormLabel>
                      <FormControl>
                        <Input placeholder="As Applicable" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="chargeLateFee"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Late payment charges</FormLabel>
                      <FormControl>
                        <Input placeholder="As Per Issuer Policy" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="termsUrl"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>View full terms URL</FormLabel>
                      <FormControl>
                        <Input placeholder="https://example.com/terms" {...field} />
                      </FormControl>
                      <FormDescription>
                        Used by &quot;View full terms: View details&quot; on the card details screen.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Eligibility + Documents */}
            <div>
              <SectionTitle>Card details — Eligibility & Documents</SectionTitle>
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="eligibility"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Eligibility (minimum requirements)</FormLabel>
                      <FormControl>
                        <Textarea
                          rows={5}
                          placeholder={
                            'Registered Business\nPAN Verified\nBusiness Bank Account\nAuthorized Representative Verified'
                          }
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>One requirement per line.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="documents"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Documents required</FormLabel>
                      <FormControl>
                        <Textarea
                          rows={5}
                          placeholder={'Company PAN\nOwner Verification\nCompany Profile'}
                          {...field}
                        />
                      </FormControl>
                      <FormDescription>One document per line.</FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="documentsNote"
                  render={({ field }) => (
                    <FormItem className="md:col-span-2">
                      <FormLabel>Documents footer note</FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Additional Documents may be requested during assessment."
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>
          </CardContent>
          <CardFooter className="flex flex-col gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" asChild>
              <Link href="/corporate-cards">Cancel</Link>
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={form.formState.isSubmitting}
            >
              {form.formState.isSubmitting
                ? mode === 'create'
                  ? 'Creating card...'
                  : 'Saving changes...'
                : mode === 'create'
                  ? 'Create card'
                  : 'Save changes'}
            </Button>
          </CardFooter>
        </form>
      </Form>
    </Card>
  )
}
