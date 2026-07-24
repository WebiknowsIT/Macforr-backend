const KYC_STEP = {
  NOT_STARTED: 0,
  AADHAAR: 1,
  PAN: 2,
  DIRECTORS: 3,
  DOCUMENTS: 4,
  AUTHORIZED_PERSON: 5,
  BANK_DEMAT: 6,
  SUBMITTED: 7,
};

const KYC_STEP_LABELS = {
  [KYC_STEP.NOT_STARTED]: 'aadhaar',
  [KYC_STEP.AADHAAR]: 'pan',
  [KYC_STEP.PAN]: 'directors',
  [KYC_STEP.DIRECTORS]: 'documents',
  [KYC_STEP.DOCUMENTS]: 'authorized_person',
  [KYC_STEP.AUTHORIZED_PERSON]: 'bank_demat',
  [KYC_STEP.BANK_DEMAT]: 'submit',
  [KYC_STEP.SUBMITTED]: 'completed',
};

const OTP_PURPOSE = {
  KYC_AADHAAR: 'kyc_aadhaar',
};

const REQUIRED_DOCUMENT_TYPES = ['incorporation', 'gst', 'pan'];

module.exports = {
  KYC_STEP,
  KYC_STEP_LABELS,
  OTP_PURPOSE,
  REQUIRED_DOCUMENT_TYPES,
};
