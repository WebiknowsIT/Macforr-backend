const { KYC_STEP } = require('./kycSteps');

// weight = share of onboarding progress. Company Profile Media is the first 50%.
// Within that 50%: bulk import starts at 25%, MPIN/activation adds 10% (bulk→35%, normal signup→10%),
// and profile/complete reaches 50%. PAN–Documents keep 12.5% each.
const ONBOARDING_STEPS = [
  { key: 'profileMedia', label: 'Company Profile Media', minStep: KYC_STEP.BANK_DEMAT, weight: 50 },
  { key: 'pan', label: 'PAN Verification', minStep: KYC_STEP.PAN, weight: 12.5 },
  { key: 'aadhaar', label: 'Aadhaar Verification', minStep: KYC_STEP.DIRECTORS, weight: 12.5 },
  { key: 'signature', label: 'Authorised Signature', minStep: KYC_STEP.DIRECTORS, weight: 12.5 },
  { key: 'documents', label: 'Document Upload', minStep: KYC_STEP.DOCUMENTS, weight: 12.5 },
  // Kept for a later release. active: false excludes them from progress and the step list.
  { key: 'businessOverview', label: 'Business Overview & Capital', active: false },
  { key: 'financials', label: 'Financial Information', active: false },
  { key: 'debt', label: 'Debt Structure', active: false },
];

const OWNER_POSITIONS = [
  'Founder',
  'Co-Founder',
  'CEO',
  'Managing Director',
  'Director',
  'Proprietor',
  'Partner',
  'Other',
];

const OWNER_POSITION_LABELS = {
  Founder: 'Founder',
  'Co-Founder': 'Co-Founder',
  CEO: 'Chief Executive Officer',
  'Managing Director': 'Managing Director',
  Director: 'Director',
  Proprietor: 'Proprietor',
  Partner: 'Partner',
  Other: 'Other',
};

const SIGNATURE_SOURCES = ['scan', 'upload'];

const ORGANIZATION_DOCUMENT_TYPES = [
  { key: 'incorporation', label: 'Certificate of Incorporation', optional: true },
  { key: 'gst', label: 'GST Certificate', optional: true },
  { key: 'iec', label: 'IEC Certificate', optional: true },
  { key: 'msme', label: 'MSME Certificate', optional: true },
  { key: 'other', label: 'Other Registration Documents', optional: true, requiresLabel: true },
];

const TURNOVER_BANDS = [
  { key: 'below_5cr', label: 'Below 5cr' },
  { key: '5cr_to_20cr', label: '5cr to 20cr' },
  { key: '20cr_to_50cr', label: '20cr to 50cr' },
  { key: '50cr_above', label: '50cr to Above' },
];

const TURNOVER_BAND_ALIASES = {
  '5cr_to_25cr': '5cr_to_20cr',
  '25cr_to_50cr': '20cr_to_50cr',
};

function canonicalizeTurnoverBand(value) {
  const key = String(value || '').trim();
  if (!key) return null;
  return TURNOVER_BAND_ALIASES[key] || key;
}

const PROFILE_MEDIA_KINDS = ['logo', 'cover', 'video', 'presentation'];

const PROFILE_SUB_STEPS = [
  { key: 'registration', label: 'CIN / GST Validation' },
  { key: 'branding', label: 'Company Branding' },
  { key: 'information', label: 'Company Information' },
  { key: 'contact', label: 'Contact & Business Presence' },
  { key: 'showcase', label: 'Company Profile Details' },
];

const CAPITAL_CURRENCIES = [{ code: 'INR', symbol: '₹', label: 'INR (₹)' }];

const CAPITAL_SUB_STEPS = [
  { key: 'authorizedCapital', label: 'Authorized share capital' },
  { key: 'paidUpCapital', label: 'Paid-up share capital' },
  { key: 'shareholders', label: 'List of shareholders' },
];

const SHAREHOLDER_CATEGORIES = [
  { key: 'individual', label: 'Individual' },
  { key: 'company', label: 'Company' },
];

const INSTRUMENT_TYPES = [
  { key: 'equity', label: 'Equity' },
  { key: 'preference', label: 'Preference' },
  { key: 'hybrid', label: 'Hybrid' },
];

const INSTRUMENT_CLASSES = [
  { key: 'equity_shares', label: 'Equity Shares' },
  { key: 'ccps', label: 'CCPS' },
  { key: 'ocd', label: 'OCD' },
  { key: 'preference_shares', label: 'Preference Shares' },
];

const SHAREHOLDER_TYPES = SHAREHOLDER_CATEGORIES.map((item) => item.key);

const DEBT_FACILITY_TYPES = [
  { key: 'term_loan', label: 'Term Loan' },
  { key: 'working_capital', label: 'Working Capital' },
  { key: 'ncd', label: 'NCD' },
  { key: 'other', label: 'Other' },
];

const FINANCIAL_DOCUMENT_TYPES = [
  { key: 'profit_loss', label: 'Profit & Loss Statement' },
  { key: 'balance_sheet', label: 'Balance Sheet' },
  { key: 'cash_flow', label: 'Cash Flow Statement' },
  { key: 'auditor_report', label: 'Auditor Report' },
  { key: 'income_tax_return', label: 'Income Tax Return' },
  { key: 'gst_return', label: 'GST Return' },
  { key: 'bank_statement', label: 'Bank Statement' },
  { key: 'annual_report', label: 'Annual Report' },
  { key: 'other', label: 'Other Financial Document' },
];

const FINANCIAL_REPORTING_PERIODS = [
  { key: 'annual', label: 'Annual' },
  { key: 'half_yearly', label: 'Half-Yearly' },
  { key: 'q1', label: 'Q1' },
  { key: 'q2', label: 'Q2' },
  { key: 'q3', label: 'Q3' },
  { key: 'q4', label: 'Q4' },
];

const DEBT_DOCUMENT_CATEGORIES = [
  {
    key: 'cibil',
    label: 'CIBIL Report',
    optional: false,
    types: [{ key: 'cibil_report', label: 'CIBIL Report' }],
  },
  {
    key: 'financial',
    label: 'Upload Financial Document',
    optional: true,
    types: [
      { key: 'credit_rating', label: 'Credit Rating Report' },
      { key: 'existing_loan_summary', label: 'Existing Loan Summary' },
      { key: 'debt_statement', label: 'Debt Statement' },
      { key: 'bank_liability', label: 'Bank Liability Statement' },
      { key: 'other', label: 'Other Document' },
    ],
  },
  {
    key: 'supporting',
    label: 'Supporting Documents',
    optional: true,
    types: [
      { key: 'itr', label: 'Income Tax Returns' },
      { key: 'loan_agreements', label: 'Existing Loan Agreements' },
      { key: 'sanction_letters', label: 'Sanction Letters' },
      { key: 'bank_statements', label: 'Bank Statements' },
      { key: 'emi_statements', label: 'EMI Statements' },
      { key: 'credit_facility_letters', label: 'Credit Facility Letters' },
      { key: 'other', label: 'Other Supporting Documents' },
    ],
  },
];

const DEBT_WHY_IMPORTANT =
  'A CIBIL report helps financial institutions assess your company creditworthiness and existing repayment behaviour.';

function listFinancialYears(count = 6) {
  const now = new Date();
  const calendarYear = now.getFullYear();
  const startYear = now.getMonth() >= 3 ? calendarYear : calendarYear - 1;

  return Array.from({ length: count }, (_, index) => {
    const year = startYear - index;
    const key = `${year}-${String(year + 1).slice(-2)}`;
    return { key, label: `FY ${key}` };
  });
}

module.exports = {
  ONBOARDING_STEPS,
  OWNER_POSITIONS,
  OWNER_POSITION_LABELS,
  SIGNATURE_SOURCES,
  ORGANIZATION_DOCUMENT_TYPES,
  TURNOVER_BANDS,
  canonicalizeTurnoverBand,
  PROFILE_MEDIA_KINDS,
  PROFILE_SUB_STEPS,
  CAPITAL_CURRENCIES,
  CAPITAL_SUB_STEPS,
  SHAREHOLDER_TYPES,
  SHAREHOLDER_CATEGORIES,
  INSTRUMENT_TYPES,
  INSTRUMENT_CLASSES,
  DEBT_FACILITY_TYPES,
  FINANCIAL_DOCUMENT_TYPES,
  FINANCIAL_REPORTING_PERIODS,
  DEBT_DOCUMENT_CATEGORIES,
  DEBT_WHY_IMPORTANT,
  listFinancialYears,
};
