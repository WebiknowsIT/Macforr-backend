const KYC_STEP = {
  AADHAAR: 'aadhaar',
  COI: 'coi',
  BANK: 'bank',
  DEMAT: 'demat',
  PROFILE: 'profile',
  COMPLETED: 'completed',
};

const INDIVIDUAL_KYC_STEPS = [
  { key: KYC_STEP.AADHAAR, label: 'Aadhaar verification' },
  { key: KYC_STEP.BANK, label: 'Bank account' },
  { key: KYC_STEP.DEMAT, label: 'Demat account' },
  { key: KYC_STEP.PROFILE, label: 'About yourself' },
];

const COMPANY_KYC_STEPS = [
  { key: KYC_STEP.AADHAAR, label: 'Aadhaar verification (owner)' },
  { key: KYC_STEP.COI, label: 'Certificate of incorporation' },
  { key: KYC_STEP.BANK, label: 'Bank account' },
  { key: KYC_STEP.DEMAT, label: 'Demat account' },
];

/** @deprecated use INDIVIDUAL_KYC_STEPS */
const KYC_STEPS = INDIVIDUAL_KYC_STEPS;

const ANNUAL_INCOME_OPTIONS = [
  '< 1L',
  '1L to 5L',
  '5L to 10L',
  '10L to 25L',
  '25L to 1 Cr',
  '> 1 Cr',
];

const OCCUPATION_OPTIONS = [
  'Business',
  'Housewife',
  'Student',
  'Professional',
  'Private Sector',
  'Government Service',
];

function getKycFlow(panType) {
  return panType === 'company' ? 'company' : 'individual';
}

function getKycStepsForFlow(flow) {
  return flow === 'company' ? COMPANY_KYC_STEPS : INDIVIDUAL_KYC_STEPS;
}

module.exports = {
  KYC_STEP,
  KYC_STEPS,
  INDIVIDUAL_KYC_STEPS,
  COMPANY_KYC_STEPS,
  ANNUAL_INCOME_OPTIONS,
  OCCUPATION_OPTIONS,
  getKycFlow,
  getKycStepsForFlow,
};
