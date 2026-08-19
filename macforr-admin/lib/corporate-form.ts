import { z } from 'zod'

const optionalText = (max = 500) =>
  z
    .string()
    .trim()
    .max(max, `Must be at most ${max} characters.`)
    .optional()
    .or(z.literal(''))

const optionalUrl = z
  .string()
  .trim()
  .optional()
  .or(z.literal(''))
  .refine(
    (value) => {
      if (!value) return true
      if (value.startsWith('/uploads/') || value.startsWith('/api/uploads/')) return true
      try {
        const parsed = new URL(value.startsWith('http') ? value : `https://${value}`)
        return Boolean(parsed.hostname)
      } catch {
        return false
      }
    },
    { message: 'Enter a valid URL or upload path.' }
  )

export const HOLDING_TYPES = [
  'gold',
  'silver',
  'unlisted_share',
  'fd',
  'ipo',
] as const

export const corporateFormSchema = z.object({
  companyName: z
    .string()
    .trim()
    .min(2, 'Company name is required.')
    .max(200, 'Company name must be at most 200 characters.'),
  contactName: optionalText(120),
  tagline: optionalText(200),
  registrationNumber: optionalText(80),
  companyType: optionalText(80),
  description: optionalText(4000),
  bio: optionalText(2000),
  workLocation: optionalText(200),
  introVideoUrl: optionalUrl,
  established: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .refine(
      (value) => !value || /^(19|20)\d{2}$/.test(value),
      'Established year must be a 4-digit year (e.g. 2019).'
    ),
  website: optionalUrl,
  linkedin: optionalUrl,
  headOffice: optionalText(1000),
  logoUrl: optionalText(500),
  coverImage: optionalText(500),
  mapImage: optionalText(500),
  address: optionalText(1000),
  boostMessage: optionalText(300),
  boostDiscountPercent: z
    .string()
    .trim()
    .optional()
    .or(z.literal(''))
    .refine(
      (value) => {
        if (!value) return true
        const num = Number(value)
        return Number.isFinite(num) && num >= 0 && num <= 100
      },
      'Boost discount must be between 0 and 100.'
    ),
  isProfileVerified: z.boolean(),
  boostEnabled: z.boolean(),
  status: z.enum(['active', 'inactive', 'blocked', 'pending']),
  industryId: z.string().optional(),
  subCategoryId: z.string().optional(),
  businessTypeId: z.string().optional(),
  coverageIds: z.array(z.string()),
})

export type CorporateFormValues = z.infer<typeof corporateFormSchema>

export type HoldingDraft = {
  type: string
  name: string
  investedAmount: string
  currentValue: string
  changePercent: string
}

export const CORPORATE_SECTIONS = [
  { id: 'personal', label: 'Personal info' },
  { id: 'company', label: 'Company detail' },
  { id: 'portfolio', label: 'Manage Portfolio' },
  { id: 'assets', label: 'Corporate Assets' },
  { id: 'documents', label: 'Documents' },
  { id: 'reels', label: 'Reels' },
] as const

export type CorporateSectionId = (typeof CORPORATE_SECTIONS)[number]['id']

export const SECTION_FIELD_MAP: Record<CorporateSectionId, Array<keyof CorporateFormValues | 'holdings'>> = {
  personal: [
    'contactName',
    'bio',
    'workLocation',
    'linkedin',
    'introVideoUrl',
    'isProfileVerified',
    'boostEnabled',
    'boostDiscountPercent',
    'boostMessage',
  ],
  company: [
    'companyName',
    'tagline',
    'registrationNumber',
    'companyType',
    'established',
    'website',
    'status',
    'industryId',
    'subCategoryId',
    'businessTypeId',
    'coverageIds',
    'logoUrl',
    'coverImage',
    'mapImage',
    'description',
    'headOffice',
    'address',
  ],
  portfolio: ['holdings'],
  assets: ['holdings'],
  documents: [],
  reels: [],
}

/** Turn holding meta object into readable label/value pairs for UI. */
export function formatHoldingMetaEntries(
  meta?: Record<string, unknown> | null
): Array<{ label: string; value: string }> {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return []

  return Object.entries(meta)
    .filter(([, value]) => value != null && value !== '')
    .map(([key, value]) => {
      const label = key
        .replace(/[_-]+/g, ' ')
        .replace(/([a-z])([A-Z])/g, '$1 $2')
        .replace(/\b\w/g, (char) => char.toUpperCase())

      let display: string
      if (typeof value === 'object') {
        display = Array.isArray(value)
          ? value.map((item) => String(item)).join(', ')
          : Object.entries(value as Record<string, unknown>)
              .map(([k, v]) => `${k}: ${String(v)}`)
              .join(', ')
      } else {
        display = String(value)
      }

      return { label, value: display }
    })
}
export function sanitizeText(value?: string | null): string {
  if (value == null) return ''
  return String(value)
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function sanitizeMultiline(value?: string | null): string {
  if (value == null) return ''
  return String(value)
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .trim()
}

export function emptyToNull(value?: string | null): string | null {
  const cleaned = sanitizeText(value)
  return cleaned ? cleaned : null
}

export function emptyMultilineToNull(value?: string | null): string | null {
  const cleaned = sanitizeMultiline(value)
  return cleaned ? cleaned : null
}

export function validateHoldings(holdings: HoldingDraft[]): string | null {
  for (let i = 0; i < holdings.length; i += 1) {
    const row = holdings[i]
    const name = sanitizeText(row.name)
    if (!name) {
      return `Holding #${i + 1}: name is required.`
    }
    if (!HOLDING_TYPES.includes(row.type as (typeof HOLDING_TYPES)[number])) {
      return `Holding #${i + 1}: invalid type.`
    }
    const invested = Number(row.investedAmount)
    const current = Number(row.currentValue)
    const change = Number(row.changePercent)
    if (!Number.isFinite(invested) || invested < 0) {
      return `Holding #${i + 1}: invested amount must be a non-negative number.`
    }
    if (!Number.isFinite(current) || current < 0) {
      return `Holding #${i + 1}: current value must be a non-negative number.`
    }
    if (!Number.isFinite(change)) {
      return `Holding #${i + 1}: change % must be a valid number.`
    }
  }
  return null
}

export function findSectionForErrors(
  errors: Partial<Record<string, unknown>>,
  holdingsError?: string | null
): CorporateSectionId {
  if (holdingsError) return 'portfolio'
  for (const section of CORPORATE_SECTIONS) {
    const fields = SECTION_FIELD_MAP[section.id]
    if (fields.some((field) => field !== 'holdings' && errors[field])) {
      return section.id
    }
  }
  return 'company'
}

export function defaultCorporateFormValues(): CorporateFormValues {
  return {
    companyName: '',
    contactName: '',
    tagline: '',
    registrationNumber: '',
    companyType: '',
    description: '',
    bio: '',
    workLocation: '',
    introVideoUrl: '',
    established: '',
    website: '',
    linkedin: '',
    headOffice: '',
    logoUrl: '',
    coverImage: '',
    mapImage: '',
    address: '',
    boostMessage: '',
    boostDiscountPercent: '',
    isProfileVerified: false,
    boostEnabled: false,
    status: 'active',
    industryId: '',
    subCategoryId: '',
    businessTypeId: '',
    coverageIds: [],
  }
}
