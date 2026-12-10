const fs = require('fs');
const bcrypt = require('bcrypt');
const XLSX = require('xlsx');
const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { createAuditLog } = require('../../../shared/utils/auditLogger');
const { KYC_STEP } = require('../constants/kycSteps');
const { SIGNUP_STEP } = require('../../investor/constants/signupSteps');
const {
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
  SHAREHOLDER_CATEGORIES,
  INSTRUMENT_TYPES,
  INSTRUMENT_CLASSES,
  DEBT_FACILITY_TYPES,
  FINANCIAL_DOCUMENT_TYPES,
  FINANCIAL_REPORTING_PERIODS,
  DEBT_DOCUMENT_CATEGORIES,
  DEBT_WHY_IMPORTANT,
  listFinancialYears,
} = require('../constants/onboardingSteps');
const surepassService = require('../../../shared/services/surepass.service');
const { resolveCompanyCategoryMasters } = require('../../../shared/services/companyCategoryMaster.service');
const { parseFinancialSpreadsheet } = require('../utils/financialDocumentPreview');
const {
  buildOnboardingSignatureUrl,
  deleteLocalOnboardingSignature,
  buildOnboardingDocumentUrl,
  deleteLocalOnboardingDocument,
  buildOnboardingProfileMediaUrl,
  deleteLocalOnboardingProfileMedia,
  buildOnboardingFinancialUrl,
  deleteLocalOnboardingFinancial,
  buildOnboardingDebtUrl,
  deleteLocalOnboardingDebt,
  resolvePublicUploadUrl,
} = require('../../../shared/middlewares/upload.middleware');

function validatePan(pan) {
  const normalized = String(pan || '').trim().toUpperCase();

  if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(normalized)) {
    throw new AppError('Invalid PAN format', 400);
  }

  return normalized;
}

function parseBoolean(value) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') {
    return ['true', '1', 'yes'].includes(value.trim().toLowerCase());
  }
  return false;
}

function isNriCorporate(corporate, meta = {}) {
  return Boolean(corporate?.is_nri || meta.isNri);
}

function parseMeta(meta) {
  if (!meta) return {};
  if (typeof meta === 'object') return meta;
  try {
    return JSON.parse(meta);
  } catch {
    return {};
  }
}

function getOwnerCompletion(corporate, meta) {
  const aadhaarVerified = Boolean(meta.aadhaarVerified || corporate.aadhaar_masked);
  const signatureSaved = Boolean(meta.eSignature?.fileUrl);
  const digilockerRequired = !isNriCorporate(corporate, meta);
  const detailsSaved = Boolean(meta.authorizedPerson?.name);
  const aadhaarStepComplete = detailsSaved && (digilockerRequired ? aadhaarVerified : true);

  return {
    aadhaarVerified,
    signatureSaved,
    digilockerRequired,
    detailsSaved,
    aadhaarStepComplete,
    signatureStepComplete: signatureSaved,
    complete: aadhaarStepComplete && signatureSaved,
  };
}

function getDocumentsCompletion(meta) {
  return Boolean(meta.organizationDocumentsComplete);
}

function getProfileMediaCompletion(meta) {
  return Boolean(meta.companyProfileComplete);
}

function getBusinessOverviewCompletion(meta) {
  return Boolean(meta.businessOverviewComplete);
}

function getFinancialsCompletion(meta) {
  return Boolean(meta.financialsComplete);
}

function getDebtCompletion(meta) {
  return Boolean(meta.debtComplete);
}

function toNumber(value) {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(String(value).replace(/,/g, '').trim());
  return Number.isFinite(n) ? n : null;
}

function parseRequiredMoney(value, field) {
  const n = toNumber(value);
  if (n === null) {
    throw new AppError(`${field} is required`, 400);
  }
  if (n < 0) {
    throw new AppError(`${field} cannot be negative`, 400);
  }
  return n;
}

function parseOptionalMoney(value, field) {
  if (value === undefined || value === null || value === '') return null;
  const n = toNumber(value);
  if (n === null || n < 0) {
    throw new AppError(`${field} must be a valid non-negative number`, 400);
  }
  return n;
}

function normalizeCurrency(value) {
  const code = String(value || 'INR').trim().toUpperCase() || 'INR';
  if (!CAPITAL_CURRENCIES.some((item) => item.code === code)) {
    throw new AppError(`currency must be one of: ${CAPITAL_CURRENCIES.map((item) => item.code).join(', ')}`, 400);
  }
  return code;
}

const INR_ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen',
];
const INR_TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigitWords(n) {
  if (n < 20) return INR_ONES[n];
  return `${INR_TENS[Math.floor(n / 10)]}${n % 10 ? ` ${INR_ONES[n % 10]}` : ''}`.trim();
}

function threeDigitWords(n) {
  if (n < 100) return twoDigitWords(n);
  const rest = n % 100;
  return `${INR_ONES[Math.floor(n / 100)]} Hundred${rest ? ` ${twoDigitWords(rest)}` : ''}`;
}

function amountInWordsInr(amount) {
  const n = Math.floor(Math.abs(Number(amount) || 0));
  if (n === 0) return 'Zero Rupees Only';

  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const hundred = n % 1000;
  const parts = [];

  if (crore) parts.push(`${threeDigitWords(crore)} Crore`);
  if (lakh) parts.push(`${twoDigitWords(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigitWords(thousand)} Thousand`);
  if (hundred) parts.push(threeDigitWords(hundred));

  return `${parts.join(' ')} Rupees Only`;
}

function formatMoneyBlock(amount, currency, extra = {}) {
  const value = toNumber(amount);
  return {
    currency: currency || 'INR',
    amount: value,
    amountInWords: value === null ? null : amountInWordsInr(value),
    ...extra,
  };
}

function splitCsvLine(line) {
  const out = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      out.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }

  out.push(current.trim());
  return out;
}

function roundMoney(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function splitPersonName(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) {
    return { firstName: null, middleName: null, lastName: null };
  }
  if (parts.length === 1) {
    return { firstName: parts[0], middleName: null, lastName: null };
  }
  return {
    firstName: parts[0],
    middleName: parts.length > 2 ? parts.slice(1, -1).join(' ') : null,
    lastName: parts[parts.length - 1],
  };
}

function normalizeShareholderCategory(value) {
  const raw = String(value || 'individual').trim().toLowerCase();
  if (['company', 'entity', 'corporate'].includes(raw)) return 'company';
  if (raw === 'individual') return 'individual';
  return null;
}

function normalizeInstrumentType(value) {
  const raw = String(value || '').trim().toLowerCase();
  const match = INSTRUMENT_TYPES.find((item) => item.key === raw || item.label.toLowerCase() === raw);
  return match ? match.key : null;
}

function normalizeInstrumentClass(value) {
  const raw = String(value || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (raw === 'ocb') return 'ocd';
  const match = INSTRUMENT_CLASSES.find(
    (item) => item.key === raw || item.label.toLowerCase().replace(/[\s-]+/g, '_') === raw
  );
  return match ? match.key : null;
}

function normalizeMobile(value) {
  const digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits || null;
}

function normalizeIsin(value) {
  return String(value || '').trim().toUpperCase() || null;
}

function validateIsin(isin) {
  if (!/^[A-Z]{2}[A-Z0-9]{9}[0-9]$/.test(isin)) {
    throw new AppError('Invalid ISIN format', 400);
  }
  return isin;
}

function validateEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError('A valid email address is required', 400);
  }
  return email;
}

function normalizeHeaderKey(value) {
  return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '');
}

const SHAREHOLDER_HEADER_MAP = {
  fullname: 'fullName',
  shareholdername: 'fullName',
  name: 'fullName',
  category: 'category',
  shareholdertype: 'category',
  type: 'category',
  pan: 'pan',
  pannumber: 'pan',
  mobile: 'mobile',
  phone: 'mobile',
  mobilenumber: 'mobile',
  aadhaarlinkedmobilenumber: 'mobile',
  aadhaarlinkedmobile: 'mobile',
  email: 'email',
  emailaddress: 'email',
  isin: 'isin',
  isinnumber: 'isin',
  instrumenttype: 'instrumentType',
  typeofinstrument: 'instrumentType',
  instrumentclass: 'instrumentClass',
  classofinstrument: 'instrumentClass',
  numberofshares: 'numberOfShares',
  sharesheld: 'numberOfShares',
  shares: 'numberOfShares',
  facevaluepershare: 'faceValuePerShare',
  facevalue: 'faceValuePerShare',
  currentvaluepershare: 'currentValuePerShare',
  currentvalue: 'currentValuePerShare',
};

const SHAREHOLDER_TEMPLATE_HEADERS = [
  'fullName',
  'category',
  'pan',
  'mobile',
  'email',
  'isin',
  'instrumentType',
  'instrumentClass',
  'numberOfShares',
  'faceValuePerShare',
  'currentValuePerShare',
];

const SHAREHOLDER_TEMPLATE_ROWS = [
  [
    'Amit Goyal',
    'individual',
    'ABCDE1234F',
    '9876543210',
    'amit@example.com',
    'INE001A01036',
    'equity',
    'equity_shares',
    220,
    10,
    125,
  ],
  [
    'Goyal Holdings Pvt Ltd',
    'company',
    'AAACG1234A',
    '9123456780',
    'cosec@example.com',
    'INE001A01036',
    'preference',
    'ccps',
    80,
    10,
    125,
  ],
];

function parseShareholderFields(input, rowLabel = '') {
  const prefix = rowLabel ? `${rowLabel}: ` : '';
  const fullName = String(input.fullName || input.name || '').trim();
  if (!fullName) {
    throw new AppError(`${prefix}fullName is required`, 400);
  }

  const category = normalizeShareholderCategory(
    input.category || input.shareholderType || input.type || 'individual'
  );
  if (!category) {
    throw new AppError(`${prefix}category must be Individual or Company`, 400);
  }

  const pan = validatePan(input.pan);
  const mobile = normalizeMobile(input.mobile || input.phone || input.aadhaarLinkedMobile);
  if (!mobile || !/^[6-9][0-9]{9}$/.test(mobile)) {
    throw new AppError(`${prefix}Aadhaar linked mobile number must be a valid 10-digit Indian number`, 400);
  }

  const email = validateEmail(input.email || input.emailAddress);
  const isin = validateIsin(normalizeIsin(input.isin || input.isinNumber));

  const instrumentType = normalizeInstrumentType(input.instrumentType || input.typeOfInstrument);
  if (!instrumentType) {
    throw new AppError(
      `${prefix}instrumentType must be one of: ${INSTRUMENT_TYPES.map((item) => item.label).join(', ')}`,
      400
    );
  }

  const instrumentClass = normalizeInstrumentClass(input.instrumentClass || input.classOfInstrument);
  if (!instrumentClass) {
    throw new AppError(
      `${prefix}instrumentClass must be one of: ${INSTRUMENT_CLASSES.map((item) => item.label).join(', ')}`,
      400
    );
  }

  const numberOfShares = parseRequiredMoney(
    input.numberOfShares ?? input.sharesHeld ?? input.shares,
    `${prefix}numberOfShares`.replace(/^: /, '')
  );
  if (numberOfShares <= 0) {
    throw new AppError(`${prefix}numberOfShares must be greater than 0`, 400);
  }

  const faceValuePerShare = parseRequiredMoney(
    input.faceValuePerShare ?? input.faceValue,
    `${prefix}faceValuePerShare`.replace(/^: /, '')
  );
  const currentValuePerShare = parseRequiredMoney(
    input.currentValuePerShare ?? input.currentValue,
    `${prefix}currentValuePerShare`.replace(/^: /, '')
  );

  const totalPaidUpValue = roundMoney(numberOfShares * faceValuePerShare);
  const totalCurrentMarketValue = roundMoney(numberOfShares * currentValuePerShare);

  return {
    fullName,
    category,
    shareholderType: category,
    pan,
    mobile,
    email,
    isin,
    instrumentType,
    instrumentClass,
    numberOfShares,
    sharesHeld: numberOfShares,
    faceValuePerShare,
    currentValuePerShare,
    totalPaidUpValue,
    totalCurrentMarketValue,
  };
}

function mapSpreadsheetRow(row) {
  const mapped = {};
  for (const [key, value] of Object.entries(row || {})) {
    const mappedKey = SHAREHOLDER_HEADER_MAP[normalizeHeaderKey(key)];
    if (mappedKey) mapped[mappedKey] = value;
  }
  return mapped;
}

function parseShareholderCsv(text) {
  const lines = String(text || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  if (!lines.length) {
    throw new AppError('Shareholder file is empty', 400);
  }

  const headers = splitCsvLine(lines[0]);
  return lines.slice(1).map((line, index) => {
    const cols = splitCsvLine(line);
    const raw = {};
    headers.forEach((header, colIndex) => {
      raw[header] = cols[colIndex];
    });
    return parseShareholderFields(mapSpreadsheetRow(raw), `Row ${index + 2}`);
  });
}

function parseShareholderSpreadsheet(file) {
  const ext = String(file.originalname || file.filename || '').toLowerCase();
  const isExcel = ext.endsWith('.xlsx') || ext.endsWith('.xls') || (file.mimetype || '').includes('spreadsheet');

  if (!isExcel) {
    return parseShareholderCsv(fs.readFileSync(file.path, 'utf8'));
  }

  const workbook = XLSX.readFile(file.path);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (!sheet) {
    throw new AppError('Shareholder file is empty', 400);
  }

  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  if (!rows.length) {
    throw new AppError('Shareholder file has no data rows', 400);
  }

  return rows.map((row, index) => parseShareholderFields(mapSpreadsheetRow(row), `Row ${index + 2}`));
}

function getShareholderTemplateCsv() {
  return [SHAREHOLDER_TEMPLATE_HEADERS.join(','), ...SHAREHOLDER_TEMPLATE_ROWS.map((row) => row.join(','))].join('\n');
}

function getShareholderTemplateXlsx() {
  const worksheet = XLSX.utils.aoa_to_sheet([SHAREHOLDER_TEMPLATE_HEADERS, ...SHAREHOLDER_TEMPLATE_ROWS]);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Shareholders');
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}

/**
 * First 50% bucket:
 * - Bulk import (admin Excel): 25% before M-PIN, 35% after activate/MPIN, 50% after profile complete
 * - Normal signup: 10% after M-PIN, 50% after profile complete
 */
function resolveProfileMediaBucketPercent({
  profileMediaComplete = false,
  importedByAdmin = false,
  mpinSet = false,
} = {}) {
  if (profileMediaComplete) return 50;
  if (importedByAdmin) return mpinSet ? 35 : 25;
  return mpinSet ? 10 : 0;
}

function buildOnboardingTracker({
  kycStep,
  panVerified,
  ownerComplete,
  aadhaarComplete,
  signatureComplete,
  documentsComplete,
  profileMediaComplete,
  businessOverviewComplete,
  financialsComplete,
  debtComplete,
  profileMediaBucketPercent,
}) {
  const completionByKey = {
    pan: Boolean(panVerified),
    owner: Boolean(ownerComplete),
    aadhaar: Boolean(aadhaarComplete),
    signature: Boolean(signatureComplete),
    documents: Boolean(documentsComplete),
    profileMedia: Boolean(profileMediaComplete),
    businessOverview: Boolean(businessOverviewComplete),
    financials: Boolean(financialsComplete),
    debt: Boolean(debtComplete),
  };
  const activeSteps = ONBOARDING_STEPS.filter((step) => step.active !== false);
  const completion = activeSteps.map((step) => Boolean(completionByKey[step.key]));

  let currentIndex = completion.findIndex((done) => !done);
  if (currentIndex === -1) {
    currentIndex = activeSteps.length;
  }

  const totalSteps = activeSteps.length;
  const completedSteps = completion.filter(Boolean).length;
  const current = currentIndex < totalSteps ? activeSteps[currentIndex] : null;
  const totalWeight = activeSteps.reduce((sum, step) => sum + (step.weight ?? 1), 0);

  // Profile Media contributes a partial bucket (0/10/25/35/50); other steps add their full weight when done.
  const profileStep = activeSteps.find((step) => step.key === 'profileMedia');
  const profileFullWeight = profileStep?.weight ?? 50;
  const profileBucket = Math.min(
    profileFullWeight,
    Number(
      profileMediaBucketPercent != null
        ? profileMediaBucketPercent
        : completionByKey.profileMedia
          ? profileFullWeight
          : 0
    )
  );
  const otherDoneWeight = activeSteps.reduce((sum, step, index) => {
    if (step.key === 'profileMedia') return sum;
    return sum + (completion[index] ? step.weight ?? 1 : 0);
  }, 0);
  const progressPercent = Math.min(100, Math.round(profileBucket + otherDoneWeight));

  return {
    currentStep: Math.min(currentIndex + 1, totalSteps),
    totalSteps,
    completedSteps,
    remainingSteps: Math.max(totalSteps - completedSteps, 0),
    // Profile Media bucket is up to 50% (with MPIN milestones); remaining steps are 12.5% each.
    progressPercent,
    overallProgressPercent: progressPercent,
    profileMediaProgressPercent: profileBucket,
    currentStepKey: current?.key || null,
    currentStepLabel: current?.label || null,
    steps: activeSteps.map((step, index) => ({
      key: step.key,
      label: step.label,
      weightPercent: totalWeight ? Math.round(((step.weight ?? 1) / totalWeight) * 1000) / 10 : 0,
      status: completion[index]
        ? 'completed'
        : index === currentIndex
          ? 'in_progress'
          : 'pending',
      ...(step.key === 'profileMedia'
        ? { progressPercent: profileBucket, complete: completion[index] }
        : {}),
    })),
  };
}

function buildTrackerFromContext(corporate, meta, progressContext = {}) {
  const owner = getOwnerCompletion(corporate, meta);
  const profileMediaComplete = getProfileMediaCompletion(meta);
  const importedByAdmin = Boolean(meta.importedByAdmin || progressContext.importedByAdmin);
  // Authenticated onboarding callers already have an M-PIN; pass mpinSet:false for unactivated imports.
  const mpinSet =
    progressContext.mpinSet != null ? Boolean(progressContext.mpinSet) : true;
  const profileMediaBucketPercent = resolveProfileMediaBucketPercent({
    profileMediaComplete,
    importedByAdmin,
    mpinSet,
  });

  return {
    ...buildOnboardingTracker({
      kycStep: corporate.kyc_step,
      panVerified: Boolean(meta.panVerified || corporate.pan || isNriCorporate(corporate, meta)),
      ownerComplete: owner.complete,
      aadhaarComplete: owner.aadhaarStepComplete,
      signatureComplete: owner.signatureStepComplete,
      documentsComplete: getDocumentsCompletion(meta),
      profileMediaComplete,
      businessOverviewComplete: getBusinessOverviewCompletion(meta),
      financialsComplete: getFinancialsCompletion(meta),
      debtComplete: getDebtCompletion(meta),
      profileMediaBucketPercent,
    }),
    ownerComplete: owner.complete,
    aadhaarComplete: owner.aadhaarStepComplete,
    signatureComplete: owner.signatureStepComplete,
    documentsComplete: getDocumentsCompletion(meta),
    profileMediaComplete,
    businessOverviewComplete: getBusinessOverviewCompletion(meta),
    financialsComplete: getFinancialsCompletion(meta),
    debtComplete: getDebtCompletion(meta),
    registrationPath: meta.registrationPath || null,
    importedByAdmin,
    mpinSet,
  };
}

function formatOwnerVerification(corporate, meta, req) {
  const person = meta.authorizedPerson || {};
  const owner = getOwnerCompletion(corporate, meta);
  const signature = meta.eSignature || null;

  return {
    name: person.name || null,
    position: person.position || null,
    positionLabel: person.position ? OWNER_POSITION_LABELS[person.position] || person.position : null,
    aadhaarMasked: corporate.aadhaar_masked || meta.aadhaarDetails?.maskedAadhaar || null,
    aadhaarVerified: owner.aadhaarVerified,
    digilockerRequired: owner.digilockerRequired,
    eSignature: signature
      ? {
          fileUrl: resolvePublicUploadUrl(signature.fileUrl, req),
          fileName: signature.fileName || null,
          source: signature.source || null,
          uploadedAt: signature.uploadedAt || null,
        }
      : null,
    detailsSaved: owner.detailsSaved,
    aadhaarStepComplete: owner.aadhaarStepComplete,
    signatureStepComplete: owner.signatureStepComplete,
    complete: owner.complete,
  };
}

async function loadCorporateContext(userId) {
  const user = await db('users')
    .where({ id: userId, role: 'corporate' })
    .whereNull('deleted_at')
    .first();

  if (!user) {
    throw new AppError('Corporate user not found', 404);
  }

  const corporate = await db('corporates')
    .where({ user_id: user.id })
    .whereNull('deleted_at')
    .first();

  if (!corporate) {
    throw new AppError('Corporate profile not found', 404);
  }

  let kycRequest = await db('kyc_requests')
    .where({ user_id: user.id, user_type: 'corporate' })
    .whereNull('deleted_at')
    .orderBy('id', 'desc')
    .first();

  if (!kycRequest) {
    const inserted = await db('kyc_requests')
      .insert({
        user_id: user.id,
        user_type: 'corporate',
        kyc_type: 'full',
        status: 'draft',
        meta: JSON.stringify({}),
      })
      .returning('*');

    kycRequest = inserted[0];
  }

  return { user, corporate, kycRequest };
}

async function loadProgressContext(userId) {
  const user = await db('users').where({ id: userId }).first('mpin_hash');
  return { mpinSet: Boolean(user?.mpin_hash) };
}

async function getTrackerForCorporate(corporate) {
  const kycRequest = await db('kyc_requests')
    .where({ user_id: corporate.user_id, user_type: 'corporate' })
    .whereNull('deleted_at')
    .orderBy('id', 'desc')
    .first();

  return buildTrackerFromContext(
    corporate,
    parseMeta(kycRequest?.meta),
    await loadProgressContext(corporate.user_id)
  );
}

async function getTrackerForUser(userId) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  return buildTrackerFromContext(
    corporate,
    parseMeta(kycRequest.meta),
    await loadProgressContext(userId)
  );
}

function assertOnboardingEditable(corporate, kycRequest) {
  // Onboarding fields stay editable at every stage (draft → review → approved).
}

async function updateKycMeta(kycRequestId, patch) {
  const kycRequest = await db('kyc_requests').where({ id: kycRequestId }).first();
  const meta = parseMeta(kycRequest.meta);

  await db('kyc_requests')
    .where({ id: kycRequestId })
    .update({
      meta: JSON.stringify({ ...meta, ...patch }),
      updated_at: db.fn.now(),
    });
}

async function getStatus({ userId, req }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  const meta = parseMeta(kycRequest.meta);
  const panDetails = meta.panDetails || {};
  const tracker = buildTrackerFromContext(
    corporate,
    meta,
    await loadProgressContext(userId)
  );

  return {
    ...tracker,
    corporateId: Number(corporate.id),
    pan: corporate.pan || null,
    cin: corporate.cin || panDetails.cin || null,
    gst: corporate.gstin || meta.gst || null,
    companyName: panDetails.companyName || (corporate.company_name === 'Pending' ? null : corporate.company_name),
    isNri: isNriCorporate(corporate, meta),
    digilockerRequired: !isNriCorporate(corporate, meta),
    panVerified: Boolean(meta.panVerified || corporate.pan || isNriCorporate(corporate, meta)),
    panDetails,
    authorizedPerson: meta.authorizedPerson || null,
    aadhaarVerified: Boolean(meta.aadhaarVerified || corporate.aadhaar_masked),
    aadhaarMasked: corporate.aadhaar_masked || null,
    ownerVerification: formatOwnerVerification(corporate, meta, req),
    digilocker: meta.digilocker
      ? {
          clientId: meta.digilocker.clientId || null,
          gateway: meta.digilocker.gateway || surepassService.getGateway(),
          expiresAt: meta.digilocker.expiresAt || null,
        }
      : null,
    ownerPositions: OWNER_POSITIONS,
    organizationDocuments: await formatOrganizationDocuments(corporate, meta, req),
    companyProfile: await formatCompanyProfile(corporate, meta, req),
    businessOverview: await formatBusinessOverview(corporate, meta, req),
    financialInformation: await formatFinancialInformation(corporate, meta, req),
    debtStructure: await formatDebtStructure(corporate, meta, req),
    onboardingComplete: tracker.totalSteps > 0 && tracker.completedSteps >= tracker.totalSteps,
  };
}

async function verifyPan({ userId, pan, isNri = false, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const currentMeta = parseMeta(kycRequest.meta);
  assertProfileMediaComplete(currentMeta);

  const nri = parseBoolean(isNri);
  const nextStep = Math.max(corporate.kyc_step, KYC_STEP.PAN);

  if (nri) {
    await db('corporates')
      .where({ id: corporate.id })
      .update({
        is_nri: true,
        kyc_step: nextStep,
        updated_at: db.fn.now(),
      });

    await updateKycMeta(kycRequest.id, {
      isNri: true,
      panVerified: true,
      panSkipped: true,
      panVerifiedAt: new Date().toISOString(),
      ...(currentMeta.companyDetailsVerified
        ? {}
        : {
            companyDetailsVerified: true,
            companyDetailsSkipped: true,
            companyDetailsVerifiedAt: new Date().toISOString(),
          }),
    });

    await createAuditLog({
      userId,
      userRole: 'corporate',
      module: 'onboarding',
      action: 'update',
      status: 'success',
      referenceId: kycRequest.id,
      referenceType: 'kyc_request',
      meta: { stage: 'pan_skipped_nri', isNri: true },
      ipAddress: context.ipAddress,
      userAgent: context.userAgent,
    });

    return {
      ...(await getTrackerForUser(userId)),
      isNri: true,
      digilockerRequired: false,
      panVerified: true,
      panSkipped: true,
      companyDetailsVerified: true,
      companyDetailsSkipped: true,
      pan: null,
      cin: null,
      companyName: null,
      panDetails: null,
    };
  }

  if (!pan) {
    throw new AppError('pan is required unless isNri is true', 400);
  }

  const normalizedPan = validatePan(pan);
  const panDetails = await surepassService.panComprehensiveVerify({ pan: normalizedPan });

  if (panDetails.panType !== 'company') {
    throw new AppError('Corporate onboarding requires a company PAN', 422);
  }

  const panCompanyName = panDetails.companyName
    ? String(panDetails.companyName).trim()
    : null;
  const shouldReplacePendingCompanyName =
    !corporate.company_name || corporate.company_name === 'Pending';

  const user = await db('users').where({ id: userId }).whereNull('deleted_at').first();
  const shouldReplacePendingUserName =
    user && (!user.name || user.name === 'Pending');

  await db.transaction(async (trx) => {
    if (panCompanyName && shouldReplacePendingUserName) {
      await trx('users')
        .where({ id: userId })
        .update({
          name: panCompanyName,
          updated_at: trx.fn.now(),
        });
    }

    await trx('corporates')
      .where({ id: corporate.id })
      .update({
        pan: normalizedPan,
        cin: panDetails.cin || corporate.cin || null,
        is_nri: false,
        company_name:
          shouldReplacePendingCompanyName && panCompanyName
            ? panCompanyName
            : corporate.company_name,
        registration_number: corporate.registration_number || panDetails.cin || null,
        kyc_step: nextStep,
        updated_at: trx.fn.now(),
      });

    await trx('kyc_documents')
      .where({ kyc_request_id: kycRequest.id, document_type: 'pan' })
      .whereNull('deleted_at')
      .update({ deleted_at: trx.fn.now() });

    await trx('kyc_documents').insert({
      kyc_request_id: kycRequest.id,
      document_type: 'pan',
      document_number: normalizedPan,
      status: 'approved',
    });

    await trx('corporate_documents')
      .where({ corporate_id: corporate.id, type: 'pan' })
      .whereNull('deleted_at')
      .update({ deleted_at: trx.fn.now() });

    await trx('corporate_documents').insert({
      corporate_id: corporate.id,
      type: 'pan',
      document_number: normalizedPan,
      status: 'approved',
    });
  });

  await updateKycMeta(kycRequest.id, {
    isNri: false,
    panVerified: true,
    panSkipped: false,
    panDetails,
    panVerifiedAt: new Date().toISOString(),
  });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: {
      stage: 'pan_verified',
      pan: normalizedPan,
      cin: panDetails.cin || null,
      source: panDetails.source,
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...(await getTrackerForUser(userId)),
    pan: normalizedPan,
    cin: panDetails.cin || null,
    companyName: panDetails.companyName || null,
    isNri: false,
    panVerified: true,
    panDetails,
  };
}

function assertPanVerified(corporate, meta) {
  if (isNriCorporate(corporate, meta)) {
    return;
  }

  if (!corporate.pan && !meta.panVerified) {
    throw new AppError('Please complete PAN verification first', 400);
  }
}

async function saveOwner({ userId, fullName, companyPosition, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  assertPanVerified(corporate, meta);

  const name = String(fullName || '').trim();
  const position = String(companyPosition || '').trim().replace(/\s+/g, ' ');

  if (!name) {
    throw new AppError('fullName is required', 400);
  }

  if (!position) {
    throw new AppError('companyPosition is required', 400);
  }

  if (position.length > 80) {
    throw new AppError('companyPosition must be 80 characters or less', 400);
  }

  const authorizedPerson = {
    name,
    position,
    savedAt: new Date().toISOString(),
  };

  await updateKycMeta(kycRequest.id, { authorizedPerson });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'owner_saved', position },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildTrackerFromContext(corporate, { ...meta, authorizedPerson }),
    authorizedPerson: {
      ...authorizedPerson,
      positionLabel: OWNER_POSITION_LABELS[position] || position,
    },
    aadhaarVerified: Boolean(meta.aadhaarVerified || corporate.aadhaar_masked),
    digilockerRequired: !isNriCorporate(corporate, meta),
  };
}

function assertDigilockerClientId(clientId) {
  const normalized = String(clientId || '').trim();

  if (!/^digilocker_[A-Za-z0-9]+$/.test(normalized)) {
    throw new AppError('Invalid Digilocker clientId', 400);
  }

  return normalized;
}

function resolveWebhookUrl() {
  if (process.env.SUREPASS_DIGILOCKER_WEBHOOK_URL) {
    return process.env.SUREPASS_DIGILOCKER_WEBHOOK_URL.replace(/\/$/, '');
  }

  const publicBase = String(process.env.APP_PUBLIC_URL || '').replace(/\/$/, '');
  if (!publicBase) {
    return null;
  }

  return `${publicBase}/api/corporate/onboarding/aadhaar/digilocker/webhook`;
}

async function initializeDigilocker({ userId, redirectUrl, skipMainScreen, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  assertPanVerified(corporate, meta);

  if (!meta.authorizedPerson?.name) {
    throw new AppError('Please save authorized person details first', 400);
  }

  const session = await surepassService.initializeDigilocker({
    logoUrl: process.env.SUREPASS_DIGILOCKER_LOGO_URL || null,
    redirectUrl: redirectUrl || process.env.SUREPASS_DIGILOCKER_REDIRECT_URL || null,
    skipMainScreen,
    webhookUrl: resolveWebhookUrl(),
  });

  const expiresAt = session.expirySeconds
    ? new Date(Date.now() + Number(session.expirySeconds) * 1000).toISOString()
    : null;

  await updateKycMeta(kycRequest.id, {
    digilocker: {
      clientId: session.clientId,
      gateway: session.gateway,
      initializedAt: new Date().toISOString(),
      expiresAt,
    },
  });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'digilocker_initialized', clientId: session.clientId },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...session,
    sdk: {
      gateway: session.gateway,
      token: session.token,
      url: session.url,
    },
  };
}

async function persistAadhaarVerification({ corporate, kycRequest, aadhaar, userId, context }) {
  const meta = parseMeta(kycRequest.meta);
  const aadhaarMasked = aadhaar.maskedAadhaar || corporate.aadhaar_masked || null;

  await db.transaction(async (trx) => {
    await trx('corporates')
      .where({ id: corporate.id })
      .update({
        aadhaar_masked: aadhaarMasked,
        updated_at: trx.fn.now(),
      });

    await trx('kyc_documents')
      .where({ kyc_request_id: kycRequest.id, document_type: 'aadhaar' })
      .whereNull('deleted_at')
      .update({ deleted_at: trx.fn.now() });

    await trx('kyc_documents').insert({
      kyc_request_id: kycRequest.id,
      document_type: 'aadhaar',
      document_number: aadhaarMasked,
      status: 'approved',
    });
  });

  const aadhaarDetails = {
    fullName: aadhaar.fullName || null,
    maskedAadhaar: aadhaarMasked,
    dob: aadhaar.dob || null,
    gender: aadhaar.gender || null,
    careOf: aadhaar.careOf || null,
    fullAddress: aadhaar.fullAddress || null,
    clientId: aadhaar.clientId || null,
  };

  await updateKycMeta(kycRequest.id, {
    aadhaarVerified: true,
    aadhaarVerifiedAt: new Date().toISOString(),
    aadhaarDetails,
  });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'aadhaar_verified', clientId: aadhaar.clientId || null },
    ipAddress: context?.ipAddress || null,
    userAgent: context?.userAgent || null,
  });

  const nextMeta = { ...meta, aadhaarVerified: true, aadhaarDetails };
  const nextCorporate = { ...corporate, aadhaar_masked: aadhaarMasked };
  const owner = getOwnerCompletion(nextCorporate, nextMeta);

  return {
    ...buildTrackerFromContext(nextCorporate, nextMeta),
    aadhaarVerified: true,
    aadhaarMasked,
    aadhaarDetails: {
      fullName: aadhaar.fullName || null,
      maskedAadhaar: aadhaarMasked,
      dob: aadhaar.dob || null,
      gender: aadhaar.gender || null,
    },
    nextOwnerStep: owner.complete ? null : 'e_signature',
  };
}

async function completeDigilocker({ userId, clientId, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  const expectedClientId = meta.digilocker?.clientId;

  if (!expectedClientId) {
    throw new AppError('Please initialize Digilocker first', 400);
  }

  const normalizedClientId = assertDigilockerClientId(clientId || expectedClientId);

  if (expectedClientId !== normalizedClientId) {
    throw new AppError(
      'clientId does not match the Digilocker session for this account. Use data.clientId from initialize, or send {} to use the current session.',
      400
    );
  }

  const aadhaar = await surepassService.downloadAadhaar(normalizedClientId);
  return persistAadhaarVerification({
    corporate,
    kycRequest,
    aadhaar,
    userId,
    context,
  });
}

async function handleDigilockerWebhook({ clientId, status, context }) {
  const normalizedClientId = assertDigilockerClientId(clientId);

  if (String(status || '').toLowerCase() !== 'success') {
    return { processed: false, reason: 'not_success' };
  }

  const requests = await db('kyc_requests')
    .where({ user_type: 'corporate' })
    .whereNull('deleted_at')
    .whereRaw('meta::text like ?', [`%${normalizedClientId}%`])
    .orderBy('id', 'desc')
    .limit(20);

  const kycRequest = requests.find((row) => {
    const meta = parseMeta(row.meta);
    return meta.digilocker?.clientId === normalizedClientId;
  });

  if (!kycRequest) {
    return { processed: false, reason: 'session_not_found' };
  }

  const corporate = await db('corporates')
    .where({ user_id: kycRequest.user_id })
    .whereNull('deleted_at')
    .first();

  if (!corporate) {
    throw new AppError('Corporate profile not found', 404);
  }

  const meta = parseMeta(kycRequest.meta);
  if (meta.aadhaarVerified) {
    return { processed: true, alreadyVerified: true };
  }

  const aadhaar = await surepassService.downloadAadhaar(normalizedClientId);
  await persistAadhaarVerification({
    corporate,
    kycRequest,
    aadhaar,
    userId: kycRequest.user_id,
    context,
  });

  return { processed: true };
}

async function uploadESignature({ userId, file, source, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  assertPanVerified(corporate, meta);

  if (!meta.authorizedPerson?.name) {
    throw new AppError('Please save authorized person details first', 400);
  }

  if (
    !isNriCorporate(corporate, meta) &&
    !meta.aadhaarVerified &&
    !corporate.aadhaar_masked
  ) {
    throw new AppError('Please verify Aadhaar first', 400);
  }

  if (!file) {
    throw new AppError('Signature file is required', 400);
  }

  const normalizedSource = String(source || 'upload').trim().toLowerCase();
  if (!SIGNATURE_SOURCES.includes(normalizedSource)) {
    throw new AppError(`source must be one of: ${SIGNATURE_SOURCES.join(', ')}`, 400);
  }

  if (meta.eSignature?.fileUrl) {
    deleteLocalOnboardingSignature(meta.eSignature.fileUrl);
  }

  const storedPath = buildOnboardingSignatureUrl(req, file.filename);
  const eSignature = {
    fileUrl: storedPath,
    fileName: file.originalname || file.filename,
    source: normalizedSource,
    uploadedAt: new Date().toISOString(),
  };

  const nextStep = Math.max(corporate.kyc_step, KYC_STEP.DIRECTORS);

  await db('corporates')
    .where({ id: corporate.id })
    .update({
      kyc_step: nextStep,
      updated_at: db.fn.now(),
    });

  await updateKycMeta(kycRequest.id, { eSignature });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'e_signature_saved', source: normalizedSource },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  const nextCorporate = { ...corporate, kyc_step: nextStep };
  const nextMeta = { ...meta, eSignature };

  return {
    ...buildTrackerFromContext(nextCorporate, nextMeta),
    ownerVerification: formatOwnerVerification(nextCorporate, nextMeta, req),
  };
}

const CIN_PATTERN = /^[UL][0-9]{5}[A-Z]{2}[0-9]{4}[A-Z]{3}[0-9]{6}$/;
const GST_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

function classifyRegistrationNumber(value) {
  const normalized = String(value || '').trim().toUpperCase();
  if (!normalized) return null;
  if (CIN_PATTERN.test(normalized)) return { kind: 'cin', value: normalized };
  if (GST_PATTERN.test(normalized)) return { kind: 'gst', value: normalized };
  return null;
}

function validateCin(cin) {
  const classified = classifyRegistrationNumber(cin);
  if (!classified || classified.kind !== 'cin') {
    throw new AppError('Invalid CIN format', 400);
  }
  return classified.value;
}

function validateGst(gst) {
  const classified = classifyRegistrationNumber(gst);
  if (!classified || classified.kind !== 'gst') {
    throw new AppError('Invalid GST format', 400);
  }
  return classified.value;
}

function resolveGst(corporate, meta) {
  return corporate.gstin || meta.gst || null;
}

function assertOwnerComplete(corporate, meta) {
  const owner = getOwnerCompletion(corporate, meta);
  if (!owner.aadhaarStepComplete) {
    throw new AppError('Please complete Aadhaar Verification first', 400);
  }
  if (!owner.signatureStepComplete) {
    throw new AppError('Please upload the Authorised Signature first', 400);
  }
}

function assertCinVerified(meta, corporate = {}) {
  if (isNriCorporate(corporate, meta)) {
    return;
  }

  if (!meta.companyDetailsVerified) {
    throw new AppError('Please complete CIN / GST validation in Company Profile Media first', 400);
  }
}

function assertProfileMediaComplete(meta) {
  if (!getProfileMediaCompletion(meta)) {
    throw new AppError('Please complete Company Profile Media first', 400);
  }
}

function assertBusinessOverviewComplete(meta) {
  if (!getBusinessOverviewCompletion(meta)) {
    throw new AppError('Please complete Business Overview & Capital first', 400);
  }
}

function assertFinancialsComplete(meta) {
  if (!getFinancialsCompletion(meta)) {
    throw new AppError('Please complete Financial Information first', 400);
  }
}

function parseDirectorMeta(meta) {
  const parsed = parseMeta(meta);
  return parsed;
}

function formatCompanyDetails(corporate) {
  const snapshot = parseMeta(corporate.company_details);

  return {
    cin: corporate.cin || snapshot.companyInfo?.cin || null,
    companyName: corporate.company_name === 'Pending' ? null : corporate.company_name,
    companyType: corporate.company_type || snapshot.companyType || null,
    rocCode: corporate.roc_code || null,
    registrationNumber: corporate.registration_number || null,
    companyCategory: corporate.company_category || null,
    classOfCompany: corporate.class_of_company || null,
    companySubCategory: corporate.company_sub_category || null,
    authorizedCapital: corporate.authorized_capital || null,
    paidUpCapital: corporate.paid_up_capital || null,
    numberOfMembers: corporate.number_of_members ?? null,
    dateOfIncorporation: corporate.date_of_incorporation || null,
    registeredAddress: corporate.address || null,
    addressOtherThanRo: corporate.address_other_than_ro || null,
    emailId: corporate.mca_email || null,
    listedStatus: corporate.listed_status || null,
    companyStatus: corporate.mca_company_status || null,
    statusUnderCirp: corporate.status_under_cirp || null,
    lastAgmDate: corporate.last_agm_date || null,
    lastBsDate: corporate.last_bs_date || null,
    directors: snapshot.directors || [],
    charges: snapshot.charges || [],
  };
}

async function listOrganizationDocuments(corporateId, req) {
  const rows = await db('corporate_documents')
    .where({ corporate_id: corporateId })
    .whereIn('type', ORGANIZATION_DOCUMENT_TYPES.map((item) => item.key))
    .whereNull('deleted_at')
    .orderBy('id', 'desc');

  return rows.map((row) => ({
    id: row.id,
    type: row.type,
    label: row.label || ORGANIZATION_DOCUMENT_TYPES.find((item) => item.key === row.type)?.label || row.type,
    fileName: row.document_number || null,
    fileUrl: resolvePublicUploadUrl(row.file_url, req),
    status: row.status,
    uploadedAt: row.created_at,
  }));
}

async function formatOrganizationDocuments(corporate, meta, req) {
  const documents = await listOrganizationDocuments(corporate.id, req);

  const skipped = Boolean(meta.companyDetailsSkipped || isNriCorporate(corporate, meta));

  return {
    cinVerified: Boolean(meta.companyDetailsVerified || isNriCorporate(corporate, meta)),
    skipped,
    cin: corporate.cin || null,
    gst: resolveGst(corporate, meta),
    complete: getDocumentsCompletion(meta),
    documentTypes: ORGANIZATION_DOCUMENT_TYPES,
    companyDetails:
      meta.companyDetailsVerified && !skipped && corporate.cin
        ? formatCompanyDetails(corporate)
        : null,
    documents,
  };
}

/** Saves CIN company details (from Surepass) on the corporate and marks company details verified. */
async function persistCinCompanyDetails({ corporate, kycRequestId, cin, details, extraMeta = {} }) {
  const info = details.companyInfo || {};
  const masters = await resolveCompanyCategoryMasters({
    companyCategory: info.companyCategory,
    companySubCategory: info.companySubCategory,
  });
  const keepSubcategory = !masters.subcategoryId && masters.categoryId === Number(corporate.category_id);
  const categoryFields = masters.categoryId
    ? {
        category_id: masters.categoryId,
        subcategory_id: keepSubcategory ? corporate.subcategory_id : masters.subcategoryId,
      }
    : {};

  await db.transaction(async (trx) => {
    await trx('corporates')
      .where({ id: corporate.id })
      .update({
        ...categoryFields,
        cin: info.cin || cin,
        company_name: details.companyName || corporate.company_name,
        company_type: details.companyType || info.companyCategory || corporate.company_type,
        registration_number: info.registrationNumber || corporate.registration_number,
        address: info.registeredAddress || corporate.address,
        roc_code: info.rocCode,
        company_category: info.companyCategory,
        class_of_company: info.classOfCompany,
        company_sub_category: info.companySubCategory,
        authorized_capital: info.authorizedCapital,
        paid_up_capital: info.paidUpCapital,
        number_of_members: info.numberOfMembers,
        date_of_incorporation: info.dateOfIncorporation,
        listed_status: info.listedStatus,
        mca_company_status: info.companyStatus,
        status_under_cirp: info.statusUnderCirp,
        last_agm_date: info.lastAgmDate,
        last_bs_date: info.lastBsDate,
        mca_email: info.emailId,
        address_other_than_ro: info.addressOtherThanRo,
        established: info.dateOfIncorporation
          ? String(info.dateOfIncorporation).slice(0, 4)
          : corporate.established,
        head_office: info.registeredAddress || corporate.head_office,
        company_details: {
          clientId: details.clientId,
          companyType: details.companyType,
          companyInfo: info,
          directors: details.directors,
          charges: details.charges,
          source: details.source,
          fetchedAt: new Date().toISOString(),
        },
        updated_at: trx.fn.now(),
      });

    const existingDirectors = await trx('corporate_directors')
      .where({ corporate_id: corporate.id })
      .whereNull('deleted_at');

    const surepassDirectorIds = existingDirectors
      .filter((row) => parseDirectorMeta(row.meta).source === 'surepass')
      .map((row) => row.id);

    if (surepassDirectorIds.length) {
      await trx('corporate_directors')
        .whereIn('id', surepassDirectorIds)
        .update({ deleted_at: trx.fn.now(), updated_at: trx.fn.now() });
    }

    if (details.directors.length) {
      await trx('corporate_directors').insert(
        details.directors.map((director) => ({
          corporate_id: corporate.id,
          full_name: director.name,
          din: director.din,
          designation: 'Director',
          is_authorized_person: false,
          meta: {
            source: 'surepass',
            startDate: director.startDate,
            endDate: director.endDate,
            surrenderedDin: director.surrenderedDin,
          },
        }))
      );
    }
  });

  await updateKycMeta(kycRequestId, {
    companyDetailsVerified: true,
    companyDetailsSkipped: false,
    companyDetailsVerifiedAt: new Date().toISOString(),
    companyDetailsClientId: details.clientId || null,
    ...extraMeta,
  });
}

/** Saves a GSTIN (and the company name when given) and marks company details verified. */
async function persistGstCompany({ corporate, kycRequestId, gst, companyName = null, gstDetails = null, extraMeta = {} }) {
  const normalizedGst = validateGst(gst);
  const updates = { updated_at: db.fn.now() };
  if (await db.schema.hasColumn('corporates', 'gstin')) {
    updates.gstin = normalizedGst;
  }
  if (companyName) {
    updates.company_name = String(companyName).trim().slice(0, 255);
  }
  if (gstDetails?.address && !corporate.address) {
    updates.address = gstDetails.address;
  }
  await db('corporates').where({ id: corporate.id }).update(updates);

  await updateKycMeta(kycRequestId, {
    gst: normalizedGst,
    gstDetails: gstDetails || null,
    companyDetailsVerified: true,
    companyDetailsSkipped: false,
    companyDetailsVerifiedAt: new Date().toISOString(),
    ...extraMeta,
  });
  return normalizedGst;
}

async function uploadOrganizationDocument({ userId, file, documentType, label, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  assertOwnerComplete(corporate, meta);
  assertProfileMediaComplete(meta);
  assertCinVerified(meta, corporate);

  const type = String(documentType || '').trim().toLowerCase();
  const typeConfig = ORGANIZATION_DOCUMENT_TYPES.find((item) => item.key === type);

  if (!typeConfig) {
    throw new AppError(
      `documentType must be one of: ${ORGANIZATION_DOCUMENT_TYPES.map((item) => item.key).join(', ')}`,
      400
    );
  }

  if (!file) {
    throw new AppError('Document file is required', 400);
  }

  const customLabel = String(label || '').trim();
  if (typeConfig.requiresLabel && !customLabel) {
    throw new AppError('Please specify the document name for Other Registration Documents', 400);
  }

  if (type !== 'other') {
    const previous = await db('corporate_documents')
      .where({ corporate_id: corporate.id, type })
      .whereNull('deleted_at');

    for (const row of previous) {
      deleteLocalOnboardingDocument(row.file_url);
    }

    if (previous.length) {
      await db('corporate_documents')
        .whereIn('id', previous.map((row) => row.id))
        .update({ deleted_at: db.fn.now(), updated_at: db.fn.now() });
    }
  }

  const fileUrl = buildOnboardingDocumentUrl(req, file.filename);
  const [document] = await db('corporate_documents')
    .insert({
      corporate_id: corporate.id,
      type,
      label: customLabel || typeConfig.label,
      document_number: file.originalname || file.filename,
      file_url: fileUrl,
      status: 'pending',
    })
    .returning('*');

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'create',
    status: 'success',
    referenceId: document.id,
    referenceType: 'corporate_document',
    meta: { stage: 'organization_document_uploaded', type },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildTrackerFromContext(corporate, meta),
    document: {
      id: document.id,
      type: document.type,
      label: document.label,
      fileName: document.document_number,
      fileUrl: resolvePublicUploadUrl(document.file_url, req),
    },
    organizationDocuments: await formatOrganizationDocuments(corporate, meta, req),
  };
}

async function deleteOrganizationDocument({ userId, documentId, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  const allowedTypes = ORGANIZATION_DOCUMENT_TYPES.map((item) => item.key);
  const document = await db('corporate_documents')
    .where({ id: documentId, corporate_id: corporate.id })
    .whereIn('type', allowedTypes)
    .whereNull('deleted_at')
    .first();

  if (!document) {
    throw new AppError('Document not found', 404);
  }

  deleteLocalOnboardingDocument(document.file_url);

  await db('corporate_documents')
    .where({ id: document.id })
    .update({ deleted_at: db.fn.now(), updated_at: db.fn.now() });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'delete',
    status: 'success',
    referenceId: document.id,
    referenceType: 'corporate_document',
    meta: { stage: 'organization_document_deleted', type: document.type },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildTrackerFromContext(corporate, meta),
    deleted: true,
    deletedIds: [String(document.id)],
    organizationDocuments: await formatOrganizationDocuments(corporate, meta, req),
  };
}

/**
 * Delete organization document(s) of type `other` by id and/or label.
 * Body/query: { documentType: "other", label?: "...", id?: 12 }
 */
async function deleteOtherOrganizationDocument({ userId, payload = {}, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  const type = String(payload.documentType || payload.type || '').trim().toLowerCase();
  if (type !== 'other') {
    throw new AppError(
      'This endpoint deletes documentType=other only. Use DELETE /onboarding/documents/:id for other types.',
      400
    );
  }

  const documentId = payload.id != null && payload.id !== '' ? Number(payload.id) : null;
  const label = String(payload.label || payload.documentName || '').trim();

  if ((!Number.isInteger(documentId) || documentId <= 0) && !label) {
    throw new AppError('Provide id and/or label to delete a documentType=other file', 400);
  }

  let query = db('corporate_documents')
    .where({ corporate_id: corporate.id, type: 'other' })
    .whereNull('deleted_at');

  if (Number.isInteger(documentId) && documentId > 0) {
    query = query.andWhere({ id: documentId });
  }
  if (label) {
    query = query.andWhereRaw('LOWER(TRIM(label)) = ?', [label.toLowerCase()]);
  }

  const documents = await query.select('*');
  if (!documents.length) {
    throw new AppError('Other registration document not found', 404);
  }

  for (const document of documents) {
    deleteLocalOnboardingDocument(document.file_url);
  }

  await db('corporate_documents')
    .whereIn(
      'id',
      documents.map((row) => row.id)
    )
    .update({ deleted_at: db.fn.now(), updated_at: db.fn.now() });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'delete',
    status: 'success',
    referenceId: documents[0].id,
    referenceType: 'corporate_document',
    meta: {
      stage: 'organization_document_other_deleted',
      type: 'other',
      label: label || null,
      deletedIds: documents.map((row) => row.id),
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildTrackerFromContext(corporate, meta),
    deleted: true,
    deletedCount: documents.length,
    deletedIds: documents.map((row) => String(row.id)),
    organizationDocuments: await formatOrganizationDocuments(corporate, meta, req),
  };
}

async function completeOrganizationDocuments({ userId, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  assertOwnerComplete(corporate, meta);
  assertProfileMediaComplete(meta);
  assertCinVerified(meta, corporate);

  const nextStep = Math.max(corporate.kyc_step, KYC_STEP.DOCUMENTS);

  await db('corporates')
    .where({ id: corporate.id })
    .update({
      kyc_step: nextStep,
      is_profile_verified: true,
      updated_at: db.fn.now(),
    });

  await updateKycMeta(kycRequest.id, {
    organizationDocumentsComplete: true,
    organizationDocumentsCompletedAt: new Date().toISOString(),
  });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'organization_documents_completed' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  const nextCorporate = { ...corporate, kyc_step: nextStep };
  const nextMeta = { ...meta, organizationDocumentsComplete: true };

  return {
    ...buildTrackerFromContext(nextCorporate, nextMeta),
    organizationDocuments: await formatOrganizationDocuments(nextCorporate, nextMeta, null),
  };
}

function assertDocumentsComplete(meta) {
  if (!getDocumentsCompletion(meta)) {
    throw new AppError('Please complete Organization Documents first', 400);
  }
}

function formatLookup(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    name: row.name,
    slug: row.slug || null,
    requiresSpecify: Boolean(row.requires_specify),
  };
}

async function listOnboardingMasters() {
  const [businessTypes, industries, subCategories, geographies, states, cities] = await Promise.all([
    db('business_types').where({ status: 'active' }).whereNull('deleted_at').orderBy('display_order', 'asc').orderBy('id', 'asc'),
    db('categories').where({ status: 'active' }).whereNull('deleted_at').orderBy('display_order', 'asc').orderBy('id', 'asc'),
    db('subcategories').where({ status: 'active' }).whereNull('deleted_at').orderBy('display_order', 'asc').orderBy('id', 'asc'),
    db('operating_geographies').where({ status: 'active' }).whereNull('deleted_at').orderBy('display_order', 'asc').orderBy('id', 'asc'),
    db('states').where({ status: 'active' }).whereNull('deleted_at').orderBy('display_order', 'asc').orderBy('id', 'asc'),
    db('cities').where({ status: 'active' }).whereNull('deleted_at').orderBy('display_order', 'asc').orderBy('id', 'asc'),
  ]);

  const industryCategories = industries.map((industry) => ({
    ...formatLookup(industry),
    subIndustryCategories: subCategories
      .filter((sub) => Number(sub.category_id) === Number(industry.id))
      .map((sub) => formatLookup(sub)),
  }));

  return {
    businessTypes: businessTypes.map((row) => formatLookup(row)),
    industryCategories,
    categories: industryCategories,
    industries: industries.map((industry) => ({
      ...formatLookup(industry),
      subCategories: subCategories
        .filter((sub) => Number(sub.category_id) === Number(industry.id))
        .map((sub) => formatLookup(sub)),
    })),
    states: states.map((state) => ({
      ...formatLookup(state),
      cities: cities
        .filter((city) => Number(city.state_id) === Number(state.id))
        .map((city) => formatLookup(city)),
    })),
    operatingGeographies: geographies.map((row) => formatLookup(row)),
    turnoverBands: TURNOVER_BANDS,
    profileSubSteps: PROFILE_SUB_STEPS,
    currencies: CAPITAL_CURRENCIES,
    shareholderCategories: SHAREHOLDER_CATEGORIES,
    shareholderTypes: SHAREHOLDER_CATEGORIES,
    instrumentTypes: INSTRUMENT_TYPES,
    instrumentClasses: INSTRUMENT_CLASSES,
    debtFacilityTypes: DEBT_FACILITY_TYPES,
    financialDocumentTypes: FINANCIAL_DOCUMENT_TYPES,
    financialYears: listFinancialYears(),
    financialReportingPeriods: FINANCIAL_REPORTING_PERIODS,
    debtDocumentCategories: DEBT_DOCUMENT_CATEGORIES,
  };
}

async function listOperatingGeographies(corporateId) {
  return db('corporate_operating_geographies as cog')
    .innerJoin('operating_geographies as geo', 'geo.id', 'cog.geography_id')
    .where('cog.corporate_id', corporateId)
    .whereNull('geo.deleted_at')
    .select(
      'geo.id',
      'geo.name',
      'geo.slug',
      'geo.requires_specify',
      'cog.specify'
    )
    .orderBy('geo.display_order', 'asc');
}

const PROFILE_MEDIA_COLUMNS = {
  logo: 'logo_url',
  cover: 'cover_image',
  video: 'intro_video_url',
  presentation: 'presentation_url',
};

const PROFILE_SECTION_KEYS = {
  branding: ['companyName'],
  information: [
    'description',
    'turnoverBand',
    'establishedOn',
    'establishedYear',
    'establishedDay',
    'establishedMonth',
    'established',
    'businessTypeId',
    'industryCategoryId',
    'categoryId',
    'industryId',
    'subIndustryCategoryId',
    'subcategoryId',
    'subCategoryId',
  ],
  contact: [
    'website',
    'linkedin',
    'youtube',
    'instagram',
    'instagramUrl',
    'facebook',
    'facebookUrl',
    'x',
    'xUrl',
    'twitter',
    'contactPhone',
    'countryCode',
    'isdCode',
    'phoneIsdCode',
    'businessEmail',
    'loginEmail',
    'email',
    'googleMapsUrl',
    'addressLine1',
    'addressLine2',
    'pinCode',
    'registeredOffice',
    'stateId',
    'cityId',
    'operatingGeographyIds',
    'geographyOther',
  ],
  showcase: ['introVideoUrl', 'youtubeUrl'],
};

function hasFilledCompanyName(corporate) {
  return Boolean(corporate.company_name && corporate.company_name !== 'Pending');
}

function flattenContactPayload(payload = {}) {
  const nested =
    payload.contact && typeof payload.contact === 'object' ? payload.contact : null;
  if (!nested) {
    return payload;
  }

  const next = { ...payload };
  for (const key of PROFILE_SECTION_KEYS.contact) {
    if (next[key] === undefined && nested[key] !== undefined) {
      next[key] = nested[key];
    }
  }
  return next;
}

function pickSectionPayload(payload, section) {
  if (!section) return payload || {};
  const source =
    section === 'contact' ? flattenContactPayload(payload || {}) : payload || {};
  const allowed = PROFILE_SECTION_KEYS[section] || [];
  return allowed.reduce((next, key) => {
    if (source && source[key] !== undefined) {
      next[key] = source[key];
    }
    return next;
  }, {});
}

async function assertLoginEmailAvailable(email, userId, trx = db) {
  const normalized = validateEmail(email);
  const taken = await trx('users')
    .whereNull('deleted_at')
    .whereRaw('LOWER(email) = ?', [normalized])
    .whereNot('id', userId)
    .first('id', 'email', 'role');

  if (taken) {
    throw new AppError(
      'This email is already used by another account. Choose a different email.',
      409
    );
  }

  return normalized;
}

function padDatePart(value) {
  return String(value).trim().padStart(2, '0');
}

function splitEstablishedDate(value) {
  const raw = value ? String(value).slice(0, 10) : '';
  const match = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) {
    return { day: null, month: null, year: null };
  }
  return { year: match[1], month: match[2], day: match[3] };
}

/** Registered office address (address, state, city, PIN) is only collected for +91 contacts. */
function isContactAddressRequired(contactIsd) {
  const digits = String(contactIsd || '').replace(/\D/g, '');
  return !digits || digits === '91';
}

const CONTACT_ADDRESS_COLUMNS = [
  'address_line_1',
  'address_line_2',
  'pin_code',
  'state',
  'state_id',
  'city',
  'city_id',
];

async function getProfileSubSteps(corporate, meta, loginEmail = null, fallbackIsd = null) {
  let subcategoryRequired = false;
  if (corporate.category_id) {
    const sub = await db('subcategories')
      .where({ category_id: corporate.category_id, status: 'active' })
      .whereNull('deleted_at')
      .first();
    subcategoryRequired = Boolean(sub);
  }

  const registrationDone = Boolean(meta.companyDetailsVerified);
  const brandingDone = hasFilledCompanyName(corporate);
  const informationDone = Boolean(
    corporate.business_type_id &&
      corporate.category_id &&
      (!subcategoryRequired || corporate.subcategory_id) &&
      canonicalizeTurnoverBand(corporate.turnover_band) &&
      String(corporate.description || '').trim() &&
      (corporate.established_on || corporate.established)
  );
  const addressRequired = isContactAddressRequired(corporate.contact_phone_isd || fallbackIsd);
  const addressDone =
    !addressRequired ||
    Boolean(
      String(corporate.address_line_1 || '').trim() &&
        corporate.state_id &&
        corporate.city_id &&
        String(corporate.pin_code || '').trim()
    );
  const contactDone = Boolean(
    String(corporate.contact_phone || '').trim() && String(loginEmail || '').trim() && addressDone
  );
  const showcaseDone = Boolean(
    meta.companyProfileShowcaseSaved || corporate.intro_video_url || corporate.presentation_url
  );

  const done = {
    registration: registrationDone,
    branding: brandingDone,
    information: informationDone,
    contact: contactDone,
    showcase: showcaseDone,
  };

  const visibleSubSteps = PROFILE_SUB_STEPS;

  let currentIndex = visibleSubSteps.findIndex((step) => !done[step.key]);
  if (currentIndex === -1) currentIndex = visibleSubSteps.length;

  return {
    registrationDone,
    brandingDone,
    informationDone,
    contactDone,
    showcaseDone,
    visibleSubSteps,
    currentSubStep: Math.min(currentIndex + 1, visibleSubSteps.length),
    subSteps: visibleSubSteps.map((step, index) => ({
      key: step.key,
      label: step.label,
      status: done[step.key]
        ? 'completed'
        : index === currentIndex
          ? 'in_progress'
          : 'pending',
    })),
  };
}

function assertProfileMediaMime(kind, mime) {
  if (kind === 'logo' || kind === 'cover') {
    if (!/^image\/(jpeg|jpg|png|webp)$/.test(mime)) {
      throw new AppError('Logo and cover must be JPEG, PNG, or WebP', 400);
    }
  }
  if (kind === 'presentation' && mime !== 'application/pdf') {
    throw new AppError('Company presentation must be a PDF', 400);
  }
  if (kind === 'video' && !/^video\/(mp4|quicktime|webm)$/.test(mime)) {
    throw new AppError('Company video must be MP4, MOV, or WebM', 400);
  }
}

function applyProfileMediaFile(corporate, kind, file, req, updates) {
  if (!file) return null;

  const normalizedKind = String(kind || '').trim().toLowerCase();
  if (!PROFILE_MEDIA_KINDS.includes(normalizedKind)) {
    throw new AppError(`kind must be one of: ${PROFILE_MEDIA_KINDS.join(', ')}`, 400);
  }

  assertProfileMediaMime(normalizedKind, file.mimetype);

  const column = PROFILE_MEDIA_COLUMNS[normalizedKind];
  if (corporate[column]) {
    deleteLocalOnboardingProfileMedia(corporate[column]);
  }

  const fileUrl = buildOnboardingProfileMediaUrl(req, file.filename);
  updates[column] = fileUrl;
  return { kind: normalizedKind, column, fileUrl };
}

function isPlaceholderSignupEmail(email) {
  return /@signup\.macforr\.local$/i.test(String(email || ''));
}

function normalizeCountryCode(value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  const digits = raw.replace(/\D/g, '');
  if (!digits || digits.length > 4) {
    throw new AppError('countryCode must be a valid calling code', 400);
  }
  return `+${digits}`;
}

async function loadSignupContact(userId) {
  if (!userId) {
    return { phone: null, countryCode: null, email: null };
  }

  const user = await db('users').where({ id: userId }).whereNull('deleted_at').first();
  if (!user) {
    return { phone: null, countryCode: null, email: null };
  }

  return {
    phone: String(user.phone || '').trim() || null,
    countryCode: String(user.phone_isd_code || '').trim() || null,
    email: isPlaceholderSignupEmail(user.email) ? null : String(user.email || '').trim() || null,
  };
}

function applySignupContactDefaults(sectionPayload, corporate, signupContact) {
  // Only fill phone/ISD defaults. Login/business emails are independent — never auto-inject them
  // into the save payload (that would overwrite the other email unintentionally).
  if (!String(sectionPayload.contactPhone || corporate.contact_phone || '').trim() && signupContact.phone) {
    sectionPayload.contactPhone = signupContact.phone;
  }

  const incomingCode = sectionPayload.countryCode ?? sectionPayload.isdCode ?? sectionPayload.phoneIsdCode;
  if (!String(incomingCode || corporate.contact_phone_isd || '').trim() && signupContact.countryCode) {
    sectionPayload.countryCode = signupContact.countryCode;
  }
}

async function formatCompanyProfile(corporate, meta, req) {
  const [businessType, industry, subCategory, state, city, geographies, signupContact] = await Promise.all([
    corporate.business_type_id
      ? db('business_types').where({ id: corporate.business_type_id }).whereNull('deleted_at').first()
      : null,
    corporate.category_id
      ? db('categories').where({ id: corporate.category_id }).whereNull('deleted_at').first()
      : null,
    corporate.subcategory_id
      ? db('subcategories').where({ id: corporate.subcategory_id }).whereNull('deleted_at').first()
      : null,
    corporate.state_id
      ? db('states').where({ id: corporate.state_id }).whereNull('deleted_at').first()
      : null,
    corporate.city_id
      ? db('cities').where({ id: corporate.city_id }).whereNull('deleted_at').first()
      : null,
    listOperatingGeographies(corporate.id),
    loadSignupContact(corporate.user_id),
  ]);

  const profile = await getProfileSubSteps(
    corporate,
    meta,
    signupContact.email,
    signupContact.countryCode
  );
  const addressRequired = isContactAddressRequired(
    corporate.contact_phone_isd || signupContact.countryCode
  );

  const turnoverKey = canonicalizeTurnoverBand(corporate.turnover_band);
  const turnover = TURNOVER_BANDS.find((item) => item.key === turnoverKey) || null;
  const establishedParts = splitEstablishedDate(corporate.established_on);
  const media = {
    videoUrl: resolvePublicUploadUrl(corporate.intro_video_url, req) || corporate.intro_video_url || null,
    presentationUrl: resolvePublicUploadUrl(corporate.presentation_url, req),
  };

  return {
    complete: getProfileMediaCompletion(meta),
    currentSubStep: profile.currentSubStep,
    totalSubSteps: profile.visibleSubSteps.length,
    subSteps: profile.subSteps,
    registration: {
      done: profile.registrationDone,
      path: meta.registrationPath || (meta.companyDetailsSkipped ? 'manual' : corporate.cin ? 'cin' : null),
      cin: corporate.cin || null,
      gst: corporate.gstin || meta.gst || null,
      skipped: Boolean(meta.companyDetailsSkipped),
      lookupFound: meta.companyDetailsLookupFound ?? (meta.companyDetailsVerified && !meta.companyDetailsSkipped ? true : null),
    },
    branding: {
      companyName: corporate.company_name === 'Pending' ? null : corporate.company_name,
      logoUrl: resolvePublicUploadUrl(corporate.logo_url, req),
      coverImage: resolvePublicUploadUrl(corporate.cover_image, req),
    },
    information: {
      businessType: formatLookup(businessType),
      industryCategoryId: industry ? Number(industry.id) : null,
      subIndustryCategoryId: subCategory ? Number(subCategory.id) : null,
      industryCategory: formatLookup(industry),
      subIndustryCategory: formatLookup(subCategory),
      industry: formatLookup(industry),
      subCategory: formatLookup(subCategory),
      turnoverBand: turnoverKey,
      turnoverLabel: turnover?.label || null,
      description: corporate.description || null,
      establishedOn: corporate.established_on || null,
      establishedDay: establishedParts.day,
      establishedMonth: establishedParts.month,
      establishedYear: corporate.established || establishedParts.year,
    },
    contact: {
      countryCode: corporate.contact_phone_isd || signupContact.countryCode || null,
      contactPhone: corporate.contact_phone || signupContact.phone || null,
      // Login identity (users.email) — use this for /login
      loginEmail: signupContact.email || null,
      email: signupContact.email || null,
      // Public/company contact email (corporates.business_email)
      businessEmail: corporate.business_email || null,
      website: corporate.website || null,
      linkedin: corporate.linkedin || null,
      youtube: corporate.youtube_url || null,
      instagram: corporate.instagram_url || null,
      facebook: corporate.facebook_url || null,
      x: corporate.x_url || null,
      googleMapsUrl: corporate.google_maps_url || null,
      operatingGeographies: geographies.map((row) => ({
        id: Number(row.id),
        name: row.name,
        slug: row.slug,
        requiresSpecify: Boolean(row.requires_specify),
        specify: row.specify || null,
      })),
      // false for international (non +91) contacts: hide address, state, city and PIN fields.
      addressRequired,
      registeredOffice: {
        addressLine1: corporate.address_line_1 || null,
        addressLine2: corporate.address_line_2 || null,
        stateId: state ? Number(state.id) : null,
        cityId: city ? Number(city.id) : null,
        state: state?.name || corporate.state || null,
        city: city?.name || corporate.city || null,
        pinCode: corporate.pin_code || null,
      },
    },
    showcase: media,
    media,
  };
}

async function saveOperatingGeographies(corporateId, geographyIds, specify) {
  const uniqueIds = [
    ...new Set(
      (geographyIds || []).map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)
    ),
  ];

  const rows = uniqueIds.length
    ? await db('operating_geographies')
        .whereIn('id', uniqueIds)
        .where({ status: 'active' })
        .whereNull('deleted_at')
    : [];

  if (rows.length !== uniqueIds.length) {
    throw new AppError('One or more operating geographies are invalid', 400);
  }

  const other = rows.find((row) => row.requires_specify || row.slug === 'other');
  const otherText = String(specify || '').trim();
  if (other && !otherText) {
    throw new AppError('Please specify the operating geography for Other', 400);
  }

  await db.transaction(async (trx) => {
    await trx('corporate_operating_geographies').where({ corporate_id: corporateId }).del();
    if (rows.length) {
      await trx('corporate_operating_geographies').insert(
        rows.map((row) => ({
          corporate_id: corporateId,
          geography_id: row.id,
          specify: row.requires_specify || row.slug === 'other' ? otherText : null,
        }))
      );
    }
  });
}

async function buildCompanyProfileUpdates(corporate, payload) {
  const updates = { updated_at: db.fn.now() };

  if (payload.companyName !== undefined) {
    const companyName = String(payload.companyName || '').trim();
    if (!companyName) {
      throw new AppError('companyName cannot be empty', 400);
    }
    updates.company_name = companyName;
  }

  const nullableMap = [
    ['description', 'description'],
    ['website', 'website'],
    ['linkedin', 'linkedin'],
    ['youtube', 'youtube_url'],
    ['instagram', 'instagram_url'],
    ['instagramUrl', 'instagram_url'],
    ['facebook', 'facebook_url'],
    ['facebookUrl', 'facebook_url'],
    ['x', 'x_url'],
    ['xUrl', 'x_url'],
    ['twitter', 'x_url'],
    ['contactPhone', 'contact_phone'],
    ['businessEmail', 'business_email'],
    ['googleMapsUrl', 'google_maps_url'],
    ['addressLine1', 'address_line_1'],
    ['addressLine2', 'address_line_2'],
    ['pinCode', 'pin_code'],
    ['introVideoUrl', 'intro_video_url'],
    ['youtubeUrl', 'intro_video_url'],
  ];

  for (const [key, column] of nullableMap) {
    if (payload[key] !== undefined) {
      updates[column] = payload[key] ? String(payload[key]).trim() : null;
    }
  }

  const countryCodeInput = payload.countryCode ?? payload.isdCode ?? payload.phoneIsdCode;
  if (countryCodeInput !== undefined) {
    updates.contact_phone_isd = countryCodeInput ? normalizeCountryCode(countryCodeInput) : null;
  }

  if (payload.turnoverBand !== undefined) {
    const band = canonicalizeTurnoverBand(payload.turnoverBand);
    if (band && !TURNOVER_BANDS.some((item) => item.key === band)) {
      throw new AppError(
        `turnoverBand must be one of: ${TURNOVER_BANDS.map((item) => item.key).join(', ')}`,
        400
      );
    }
    updates.turnover_band = band || null;
  }

  if (payload.establishedOn !== undefined) {
    updates.established_on = payload.establishedOn || null;
    if (payload.establishedOn) {
      updates.established = String(payload.establishedOn).slice(0, 4);
    }
  }

  const establishedYear =
    payload.establishedYear !== undefined
      ? payload.establishedYear
      : payload.established?.year;
  const establishedMonth =
    payload.establishedMonth !== undefined
      ? payload.establishedMonth
      : payload.established?.month;
  const establishedDay =
    payload.establishedDay !== undefined
      ? payload.establishedDay
      : payload.established?.day;

  if (
    payload.establishedOn === undefined &&
    (payload.establishedYear !== undefined ||
      payload.establishedMonth !== undefined ||
      payload.establishedDay !== undefined ||
      payload.established !== undefined)
  ) {
    if (establishedYear !== undefined) {
      updates.established = establishedYear ? String(establishedYear).trim() : null;
    }
    if (establishedYear && establishedMonth && establishedDay) {
      updates.established_on = `${String(establishedYear).trim()}-${padDatePart(establishedMonth)}-${padDatePart(establishedDay)}`;
      updates.established = String(establishedYear).trim();
    }
  }

  if (payload.addressLine1 === undefined && payload.registeredOffice?.addressLine1 !== undefined) {
    updates.address_line_1 = payload.registeredOffice.addressLine1
      ? String(payload.registeredOffice.addressLine1).trim()
      : null;
  }
  if (payload.addressLine2 === undefined && payload.registeredOffice?.addressLine2 !== undefined) {
    updates.address_line_2 = payload.registeredOffice.addressLine2
      ? String(payload.registeredOffice.addressLine2).trim()
      : null;
  }
  if (payload.pinCode === undefined && payload.registeredOffice?.pinCode !== undefined) {
    updates.pin_code = payload.registeredOffice.pinCode
      ? String(payload.registeredOffice.pinCode).trim()
      : null;
  }

  async function resolveFk(table, value, label) {
    if (!value) return null;
    const row = await db(table).where({ id: Number(value), status: 'active' }).whereNull('deleted_at').first();
    if (!row) {
      throw new AppError(`Invalid ${label}`, 400);
    }
    return Number(row.id);
  }

  if (payload.businessTypeId !== undefined) {
    updates.business_type_id = await resolveFk('business_types', payload.businessTypeId, 'business type');
  }
  if (
    payload.industryCategoryId !== undefined ||
    payload.categoryId !== undefined ||
    payload.industryId !== undefined
  ) {
    updates.category_id = await resolveFk(
      'categories',
      payload.industryCategoryId ?? payload.categoryId ?? payload.industryId,
      'industry category'
    );
  }
  if (
    payload.subIndustryCategoryId !== undefined ||
    payload.subcategoryId !== undefined ||
    payload.subCategoryId !== undefined
  ) {
    const subId =
      payload.subIndustryCategoryId ?? payload.subcategoryId ?? payload.subCategoryId
        ? Number(payload.subIndustryCategoryId ?? payload.subcategoryId ?? payload.subCategoryId)
        : null;
    if (subId) {
      const sub = await db('subcategories')
        .where({ id: subId, status: 'active' })
        .whereNull('deleted_at')
        .first();
      if (!sub) {
        throw new AppError('Invalid sub industry category', 400);
      }
      const categoryId = updates.category_id || corporate.category_id;
      if (categoryId && Number(sub.category_id) !== Number(categoryId)) {
        throw new AppError('Sub industry category does not belong to the selected industry category', 400);
      }
      updates.subcategory_id = subId;
    } else {
      updates.subcategory_id = null;
    }
  }

  const stateIdValue = payload.stateId ?? payload.registeredOffice?.stateId;
  const cityIdValue = payload.cityId ?? payload.registeredOffice?.cityId;

  if (stateIdValue !== undefined) {
    const stateId = await resolveFk('states', stateIdValue, 'state');
    updates.state_id = stateId;
    if (stateId) {
      const state = await db('states').where({ id: stateId }).first();
      updates.state = state?.name || null;
    } else {
      updates.state = null;
    }
  }

  if (cityIdValue !== undefined) {
    if (!cityIdValue) {
      updates.city_id = null;
      updates.city = null;
    } else {
      const city = await db('cities')
        .where({ id: Number(cityIdValue), status: 'active' })
        .whereNull('deleted_at')
        .first();
      if (!city) {
        throw new AppError('Invalid city', 400);
      }
      const stateId = updates.state_id || corporate.state_id;
      if (stateId && city.state_id && Number(city.state_id) !== Number(stateId)) {
        throw new AppError('City does not belong to the selected state', 400);
      }
      updates.city_id = Number(city.id);
      updates.city = city.name;
      if (!updates.state_id && city.state_id) {
        updates.state_id = Number(city.state_id);
        const state = await db('states').where({ id: city.state_id }).first();
        updates.state = state?.name || updates.state || null;
      }
    }
  }

  return updates;
}

async function saveCompanyProfile({
  userId,
  payload,
  files,
  req,
  context,
  section = null,
}) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);

  const sectionPayload = pickSectionPayload(payload || {}, section);
  if (!section || section === 'contact') {
    const signupContact = await loadSignupContact(userId);
    applySignupContactDefaults(sectionPayload, corporate, signupContact);
  }
  const updates = await buildCompanyProfileUpdates(corporate, sectionPayload);

  if (!section || section === 'contact') {
    const effectiveIsd = Object.prototype.hasOwnProperty.call(updates, 'contact_phone_isd')
      ? updates.contact_phone_isd
      : corporate.contact_phone_isd;
    if (!isContactAddressRequired(effectiveIsd)) {
      for (const column of CONTACT_ADDRESS_COLUMNS) {
        updates[column] = null;
      }
    }
  }

  if (!section || section === 'branding') {
    applyProfileMediaFile(corporate, 'logo', files?.logo, req, updates);
    applyProfileMediaFile(corporate, 'cover', files?.cover, req, updates);
  }

  if (!section || section === 'showcase') {
    applyProfileMediaFile(corporate, 'video', files?.video, req, updates);
    applyProfileMediaFile(corporate, 'presentation', files?.presentation, req, updates);
  }

  if (
    Object.prototype.hasOwnProperty.call(updates, 'intro_video_url') &&
    updates.intro_video_url !== corporate.intro_video_url
  ) {
    deleteLocalOnboardingProfileMedia(corporate.intro_video_url);
  }

  // Independent fields:
  // - loginEmail / email → users.email (login only)
  // - businessEmail → corporates.business_email (company contact only)
  let nextLoginEmail = null;
  if (!section || section === 'contact') {
    const hasLoginEmailField =
      sectionPayload.loginEmail !== undefined || sectionPayload.email !== undefined;
    const hasBusinessEmailField = sectionPayload.businessEmail !== undefined;
    const rawLoginEmail = hasLoginEmailField
      ? sectionPayload.loginEmail ?? sectionPayload.email
      : undefined;

    if (hasLoginEmailField) {
      if (!String(rawLoginEmail || '').trim()) {
        throw new AppError('A valid login email is required', 400);
      }
      nextLoginEmail = await assertLoginEmailAvailable(rawLoginEmail, userId);
    }

    if (hasBusinessEmailField) {
      if (updates.business_email) {
        updates.business_email = validateEmail(updates.business_email);
      }
    } else {
      delete updates.business_email;
    }
  }

  await db.transaction(async (trx) => {
    if (nextLoginEmail) {
      await assertLoginEmailAvailable(nextLoginEmail, userId, trx);
      await trx('users').where({ id: userId }).whereNull('deleted_at').update({
        email: nextLoginEmail,
        updated_at: trx.fn.now(),
      });
    }

    await trx('corporates').where({ id: corporate.id }).update(updates);
  });

  if (Array.isArray(sectionPayload.operatingGeographyIds) || sectionPayload.geographyOther !== undefined) {
    await saveOperatingGeographies(
      corporate.id,
      sectionPayload.operatingGeographyIds || [],
      sectionPayload.geographyOther
    );
  }

  const nextMetaPatch = {};
  if (section === 'showcase') {
    nextMetaPatch.companyProfileShowcaseSaved = true;
  }

  if (Object.keys(nextMetaPatch).length) {
    await updateKycMeta(kycRequest.id, nextMetaPatch);
  }

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: {
      stage: section ? `company_profile_${section}_saved` : 'company_profile_saved',
      section: section || 'all',
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  const updated = await db('corporates').where({ id: corporate.id }).first();
  const nextMeta = { ...meta, ...nextMetaPatch };
  const companyProfile = await formatCompanyProfile(updated, nextMeta, req);
  return {
    ...buildTrackerFromContext(updated, nextMeta),
    savedSection: section || 'all',
    currentSubStep: companyProfile.currentSubStep,
    totalSubSteps: companyProfile.totalSubSteps,
    subSteps: companyProfile.subSteps,
    companyProfile,
  };
}

/**
 * Company Profile Media, sub-step 1: CIN or GST validation.
 * The company-details lookup fills name, address and incorporation details when found;
 * otherwise the number is saved and the user fills Branding / Information manually.
 * payload: { idNumber } (CIN or GSTIN) or { skip: true } when the company has neither.
 */
async function saveCompanyRegistration({ userId, payload = {}, req, context = {} }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const skip = parseBoolean(payload.skip ?? payload.noRegistration);
  let lookupFound = false;
  let registrationPath = 'manual';
  let idNumber = null;

  if (skip) {
    await updateKycMeta(kycRequest.id, {
      registrationPath,
      companyDetailsVerified: true,
      companyDetailsSkipped: true,
      companyDetailsLookupFound: false,
      companyDetailsVerifiedAt: new Date().toISOString(),
    });
  } else {
    const registration = classifyRegistrationNumber(payload.idNumber || payload.cin || payload.gst || payload.gstin);
    if (!registration) {
      throw new AppError('Enter a valid CIN or GST number, or set skip to true', 400);
    }
    idNumber = registration.value;
    registrationPath = registration.kind;

    let lookup = null;
    try {
      lookup = await surepassService.companyDetails(registration.value);
    } catch (error) {
      console.warn(`[onboarding] company lookup failed for ${registration.value}: ${error.message}`);
    }
    lookupFound = Boolean(lookup?.companyName);

    if (registration.kind === 'cin') {
      if (lookupFound) {
        await persistCinCompanyDetails({
          corporate,
          kycRequestId: kycRequest.id,
          cin: registration.value,
          details: lookup,
          extraMeta: { registrationPath, companyDetailsLookupFound: true },
        });
      } else {
        await db('corporates')
          .where({ id: corporate.id })
          .update({ cin: registration.value, updated_at: db.fn.now() });
        await updateKycMeta(kycRequest.id, {
          registrationPath,
          companyDetailsVerified: true,
          companyDetailsSkipped: false,
          companyDetailsLookupFound: false,
          companyDetailsVerifiedAt: new Date().toISOString(),
        });
      }
    } else {
      const linkedCin = classifyRegistrationNumber(lookup?.companyInfo?.cin || lookup?.companyId);
      if (lookupFound && linkedCin?.kind === 'cin') {
        await persistCinCompanyDetails({
          corporate,
          kycRequestId: kycRequest.id,
          cin: linkedCin.value,
          details: lookup,
        });
      }
      await persistGstCompany({
        corporate,
        kycRequestId: kycRequest.id,
        gst: registration.value,
        companyName: lookupFound ? lookup.companyName : null,
        gstDetails: lookupFound
          ? {
              companyName: lookup.companyName,
              address: lookup.companyInfo?.registeredAddress || null,
              source: lookup.source,
            }
          : null,
        extraMeta: { registrationPath, companyDetailsLookupFound: lookupFound },
      });
    }
  }

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'company_registration_saved', registrationPath, idNumber, lookupFound },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  const fresh = await loadCorporateContext(userId);
  const nextMeta = parseMeta(fresh.kycRequest.meta);
  const companyProfile = await formatCompanyProfile(fresh.corporate, nextMeta, req);

  return {
    ...buildTrackerFromContext(fresh.corporate, nextMeta),
    savedSection: 'registration',
    registrationPath,
    lookupFound,
    message: skip
      ? 'No CIN or GST. Fill in your company details next.'
      : lookupFound
        ? 'Company details fetched. Review them in the next steps.'
        : 'Company details were not found for this number. Please fill them in manually.',
    currentSubStep: companyProfile.currentSubStep,
    totalSubSteps: companyProfile.totalSubSteps,
    subSteps: companyProfile.subSteps,
    companyProfile,
  };
}

async function saveCompanyProfileBranding({ userId, payload, files, req, context }) {
  return saveCompanyProfile({
    userId,
    payload,
    files,
    req,
    context,
    section: 'branding',
  });
}

async function saveCompanyProfileInformation({ userId, payload, req, context }) {
  return saveCompanyProfile({
    userId,
    payload,
    req,
    context,
    section: 'information',
  });
}

async function saveCompanyProfileContact({ userId, payload, req, context }) {
  return saveCompanyProfile({
    userId,
    payload,
    req,
    context,
    section: 'contact',
  });
}

async function saveCompanyProfileShowcase({ userId, payload, files, req, context }) {
  return saveCompanyProfile({
    userId,
    payload,
    files,
    req,
    context,
    section: 'showcase',
  });
}

async function uploadCompanyProfileMedia({ userId, file, kind, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);

  if (!file) {
    throw new AppError('file is required', 400);
  }

  const updates = { updated_at: db.fn.now() };
  const stored = applyProfileMediaFile(corporate, kind, file, req, updates);
  if (!stored) {
    throw new AppError('file is required', 400);
  }

  await db('corporates').where({ id: corporate.id }).update(updates);

  const nextMetaPatch = {};
  if (stored.kind === 'video' || stored.kind === 'presentation') {
    nextMetaPatch.companyProfileShowcaseSaved = true;
    await updateKycMeta(kycRequest.id, nextMetaPatch);
  }

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'company_profile_media_uploaded', kind: stored.kind },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  const updated = await db('corporates').where({ id: corporate.id }).first();
  const nextMeta = { ...meta, ...nextMetaPatch };
  return {
    ...buildTrackerFromContext(updated, nextMeta),
    kind: stored.kind,
    fileUrl: resolvePublicUploadUrl(stored.fileUrl, req),
    companyProfile: await formatCompanyProfile(updated, nextMeta, req),
  };
}

async function completeCompanyProfile({ userId, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  const signupContact = await loadSignupContact(userId);

  const profile = await getProfileSubSteps(
    corporate,
    meta,
    signupContact.email,
    signupContact.countryCode
  );
  const missing = profile.visibleSubSteps
    .filter((step) => step.key !== 'showcase' && !profile[`${step.key}Done`])
    .map((step) => step.label);

  if (missing.length) {
    throw new AppError(`Please complete: ${missing.join(', ')}`, 400);
  }

  const nextStep = Math.max(corporate.kyc_step, KYC_STEP.BANK_DEMAT);
  const corporateUpdate = {
    kyc_step: nextStep,
    updated_at: db.fn.now(),
  };
  if (isNriCorporate(corporate, meta)) {
    corporateUpdate.is_profile_verified = true;
  }
  await db('corporates').where({ id: corporate.id }).update(corporateUpdate);

  await updateKycMeta(kycRequest.id, {
    companyProfileComplete: true,
    companyProfileCompletedAt: new Date().toISOString(),
  });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'company_profile_completed' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  const nextCorporate = { ...corporate, kyc_step: nextStep };
  const nextMeta = { ...meta, companyProfileComplete: true };
  const companyProfile = await formatCompanyProfile(nextCorporate, nextMeta, req);

  return {
    ...buildTrackerFromContext(nextCorporate, nextMeta),
    currentSubStep: companyProfile.currentSubStep,
    totalSubSteps: companyProfile.totalSubSteps,
    subSteps: companyProfile.subSteps,
    companyProfile,
  };
}

async function listShareholders(corporateId) {
  return db('corporate_investors')
    .where({ corporate_id: corporateId })
    .whereNull('deleted_at')
    .orderBy('id', 'asc');
}

function formatShareholder(row) {
  const numberOfShares = toNumber(row.shares_held);
  const faceValuePerShare = toNumber(row.face_value_per_share);
  const currentValuePerShare = toNumber(row.current_value_per_share);
  const totalPaidUpValue = toNumber(row.total_paid_up_value)
    ?? toNumber(row.investment_amount)
    ?? (numberOfShares !== null && faceValuePerShare !== null
      ? roundMoney(numberOfShares * faceValuePerShare)
      : null);
  const totalCurrentMarketValue = toNumber(row.total_current_market_value)
    ?? (numberOfShares !== null && currentValuePerShare !== null
      ? roundMoney(numberOfShares * currentValuePerShare)
      : null);
  const category = row.category || row.shareholder_type || 'individual';
  const instrumentType = INSTRUMENT_TYPES.find((item) => item.key === row.instrument_type) || null;
  const instrumentClass = INSTRUMENT_CLASSES.find((item) => item.key === row.instrument_class) || null;
  const mappingId = Number(row.id);

  return {
    id: mappingId,
    fullName: row.full_name,
    category,
    shareholderType: category,
    pan: row.pan || null,
    mobile: row.phone || row.mobile || null,
    email: row.email || null,
    isin: row.isin || null,
    instrumentType: row.instrument_type || null,
    instrumentTypeLabel: instrumentType?.label || null,
    instrumentClass: row.instrument_class || null,
    instrumentClassLabel: instrumentClass?.label || null,
    numberOfShares,
    sharesHeld: numberOfShares,
    faceValuePerShare,
    faceValuePerShareInWords: faceValuePerShare === null ? null : amountInWordsInr(faceValuePerShare),
    totalPaidUpValue,
    totalPaidUpValueInWords: totalPaidUpValue === null ? null : amountInWordsInr(totalPaidUpValue),
    currentValuePerShare,
    currentValuePerShareInWords:
      currentValuePerShare === null ? null : amountInWordsInr(currentValuePerShare),
    totalCurrentMarketValue,
    totalCurrentMarketValueInWords:
      totalCurrentMarketValue === null ? null : amountInWordsInr(totalCurrentMarketValue),
    investorId: row.investor_id ? Number(row.investor_id) : null,
    corporateInvestorId: mappingId,
  };
}

function shareholderMappingPayload(corporateId, parsed, investorId, userId) {
  return {
    corporate_id: corporateId,
    investor_id: investorId,
    full_name: parsed.fullName,
    email: parsed.email,
    phone: parsed.mobile,
    shares_held: parsed.numberOfShares,
    investment_amount: parsed.totalPaidUpValue,
    pan: parsed.pan,
    category: parsed.category,
    isin: parsed.isin,
    instrument_type: parsed.instrumentType,
    instrument_class: parsed.instrumentClass,
    face_value_per_share: parsed.faceValuePerShare,
    total_paid_up_value: parsed.totalPaidUpValue,
    current_value_per_share: parsed.currentValuePerShare,
    total_current_market_value: parsed.totalCurrentMarketValue,
    source: 'manual',
    status: 'active',
    updated_by: userId,
  };
}

async function assertShareholderPaidUpCap(corporate, incomingPaidUp, excludeShareholderId, trx = db) {
  const authorized = toNumber(corporate.authorized_share_amount);
  if (authorized === null) {
    throw new AppError('Please save Authorized Share Capital first', 400);
  }

  let query = trx('corporate_investors')
    .where({ corporate_id: corporate.id })
    .whereNull('deleted_at');

  if (excludeShareholderId) {
    query = query.whereNot('id', excludeShareholderId);
  }

  const existing = await query.select('total_paid_up_value', 'shares_held', 'face_value_per_share');
  const existingTotal = existing.reduce((sum, row) => {
    const paidUp = toNumber(row.total_paid_up_value);
    if (paidUp !== null) return sum + paidUp;
    const shares = toNumber(row.shares_held) || 0;
    const face = toNumber(row.face_value_per_share) || 0;
    return sum + roundMoney(shares * face);
  }, 0);

  if (roundMoney(existingTotal + incomingPaidUp) > authorized) {
    throw new AppError(
      'Total paid-up value of shareholders cannot be greater than authorized share capital',
      400
    );
  }
}

async function findInvestorForShareholder(trx, parsed) {
  const byPan = await trx('investors').where({ pan: parsed.pan }).whereNull('deleted_at').first();
  if (byPan) return byPan;

  const userByPhone = await trx('users')
    .where({ phone: parsed.mobile, role: 'investor' })
    .whereNull('deleted_at')
    .first();
  if (userByPhone) {
    const investor = await trx('investors')
      .where({ user_id: userByPhone.id })
      .whereNull('deleted_at')
      .first();
    if (investor?.pan && investor.pan !== parsed.pan) {
      throw new AppError('This mobile number is already linked to another investor PAN', 409);
    }
    if (investor) return investor;
  }

  const userByEmail = await trx('users')
    .where({ email: parsed.email, role: 'investor' })
    .whereNull('deleted_at')
    .first();
  if (userByEmail) {
    const investor = await trx('investors')
      .where({ user_id: userByEmail.id })
      .whereNull('deleted_at')
      .first();
    if (investor?.pan && investor.pan !== parsed.pan) {
      throw new AppError('This email is already linked to another investor PAN', 409);
    }
    return investor;
  }

  return null;
}

async function upsertInvestorFromShareholder(trx, { userId, parsed }) {
  let investor = await findInvestorForShareholder(trx, parsed);
  const names = splitPersonName(parsed.fullName);

  if (!investor) {
    const hashedPassword = await bcrypt.hash(`sys_${Math.random().toString(36).slice(2)}_${Date.now()}`, 10);
    const emailTaken = await trx('users').where({ email: parsed.email }).whereNull('deleted_at').first();
    const userEmail = emailTaken
      ? `onboard_${Date.now()}_${Math.round(Math.random() * 1e6)}@shareholder.macforr.local`
      : parsed.email;

    const [user] = await trx('users')
      .insert({
        name: parsed.fullName,
        email: userEmail,
        phone: parsed.mobile,
        password: hashedPassword,
        role: 'investor',
        status: 'pending',
        phone_isd_code: '+91',
        created_by: userId,
      })
      .returning('*');

    const [created] = await trx('investors')
      .insert({
        user_id: user.id,
        first_name: names.firstName,
        middle_name: names.middleName,
        last_name: names.lastName,
        pan: parsed.pan,
        status: 'pending',
        signup_step: SIGNUP_STEP.PHONE,
        created_by: userId,
      })
      .returning('*');

    return created;
  }

  const investorPatch = {
    updated_at: trx.fn.now(),
    updated_by: userId,
  };
  if (!investor.pan) investorPatch.pan = parsed.pan;
  if (!investor.first_name) {
    investorPatch.first_name = names.firstName;
    investorPatch.middle_name = names.middleName;
    investorPatch.last_name = names.lastName;
  }
  await trx('investors').where({ id: investor.id }).update(investorPatch);
  if (investor.user_id) {
    await trx('users').where({ id: investor.user_id }).update({
      name: parsed.fullName,
      updated_at: trx.fn.now(),
    });
  }

  return investor;
}

function shareholderMeta(existingMeta, parsed) {
  return {
    ...existingMeta,
    origin: existingMeta.origin || 'onboarding_shareholder',
    isin: parsed.isin,
    instrumentType: parsed.instrumentType,
    instrumentClass: parsed.instrumentClass,
  };
}

async function persistShareholder(trx, { corporate, userId, parsed, existingId = null }) {
  const investor = await upsertInvestorFromShareholder(trx, { userId, parsed });

  let existing = null;
  if (existingId) {
    existing = await trx('corporate_investors')
      .where({ id: existingId, corporate_id: corporate.id })
      .whereNull('deleted_at')
      .first();

    if (!existing) {
      throw new AppError('Shareholder not found', 404);
    }
  } else {
    existing = await trx('corporate_investors')
      .where({ corporate_id: corporate.id, investor_id: investor.id })
      .whereNull('deleted_at')
      .first();
  }

  if (existing) {
    const otherMapping = await trx('corporate_investors')
      .where({ corporate_id: corporate.id, investor_id: investor.id })
      .whereNull('deleted_at')
      .whereNot('id', existing.id)
      .first();

    if (otherMapping) {
      throw new AppError('This investor is already mapped to this company', 409);
    }
  }

  let duplicateQuery = trx('corporate_investors')
    .where({ corporate_id: corporate.id, pan: parsed.pan })
    .whereNull('deleted_at');
  if (existing) {
    duplicateQuery = duplicateQuery.whereNot('id', existing.id);
  }
  const duplicatePan = await duplicateQuery.first();

  if (duplicatePan) {
    throw new AppError('A shareholder with this PAN already exists for this company', 409);
  }

  const payload = shareholderMappingPayload(corporate.id, parsed, investor.id, userId);

  if (existing) {
    const [updated] = await trx('corporate_investors')
      .where({ id: existing.id })
      .update({
        ...payload,
        meta: shareholderMeta(parseMeta(existing.meta), parsed),
        updated_at: trx.fn.now(),
      })
      .returning('*');
    return updated;
  }

  const [created] = await trx('corporate_investors')
    .insert({
      ...payload,
      meta: shareholderMeta({}, parsed),
      created_by: userId,
    })
    .returning('*');
  return created;
}

async function getCapitalSubSteps(corporate) {
  const shareholders = await listShareholders(corporate.id);
  const authorizedDone = toNumber(corporate.authorized_share_amount) !== null
    && toNumber(corporate.authorized_share_count) !== null
    && toNumber(corporate.authorized_face_value) !== null;
  const paidUpDone = toNumber(corporate.paid_up_share_amount) !== null
    && toNumber(corporate.paid_up_share_count) !== null;
  const shareholdersDone = shareholders.length > 0;

  const done = {
    authorizedCapital: authorizedDone,
    paidUpCapital: paidUpDone,
    shareholders: shareholdersDone,
  };

  let currentIndex = CAPITAL_SUB_STEPS.findIndex((step) => !done[step.key]);
  if (currentIndex === -1) currentIndex = CAPITAL_SUB_STEPS.length;

  return {
    authorizedDone,
    paidUpDone,
    shareholdersDone,
    shareholders,
    currentSubStep: Math.min(currentIndex + 1, CAPITAL_SUB_STEPS.length),
    subSteps: CAPITAL_SUB_STEPS.map((step, index) => ({
      key: step.key,
      label: step.label,
      status: done[step.key]
        ? 'completed'
        : index === currentIndex
          ? 'in_progress'
          : 'pending',
    })),
  };
}

async function formatBusinessOverview(corporate, meta, req) {
  const capital = await getCapitalSubSteps(corporate);

  return {
    complete: getBusinessOverviewCompletion(meta),
    currentSubStep: capital.currentSubStep,
    totalSubSteps: CAPITAL_SUB_STEPS.length,
    subSteps: capital.subSteps,
    mca: {
      authorizedCapital: corporate.authorized_capital || null,
      paidUpCapital: corporate.paid_up_capital || null,
    },
    authorizedCapital: {
      ...formatMoneyBlock(corporate.authorized_share_amount, corporate.authorized_currency, {
        numberOfShares: toNumber(corporate.authorized_share_count),
        faceValuePerShare: toNumber(corporate.authorized_face_value),
      }),
      documentUrl: resolvePublicUploadUrl(corporate.authorized_document_url, req),
      documentOptional: true,
      complete: capital.authorizedDone,
    },
    paidUpCapital: {
      ...formatMoneyBlock(corporate.paid_up_share_amount, corporate.paid_up_currency, {
        numberOfShares: toNumber(corporate.paid_up_share_count),
      }),
      documentUrl: resolvePublicUploadUrl(corporate.paid_up_document_url, req),
      documentOptional: true,
      complete: capital.paidUpDone,
    },
    shareholders: {
      count: capital.shareholders.length,
      items: capital.shareholders.map(formatShareholder),
      complete: capital.shareholdersDone,
    },
  };
}

async function formatFinancialInformation(corporate, meta, req) {
  const documents = await db('corporate_financials')
    .where({ corporate_id: corporate.id })
    .whereNull('deleted_at')
    .orderBy('created_at', 'desc')
    .orderBy('id', 'desc');

  return {
    complete: getFinancialsCompletion(meta),
    documents: documents.map((row) => formatFinancialDocument(row, req, { includePreview: false })),
  };
}

function formatFileSizeLabel(bytes) {
  const size = Number(bytes) || 0;
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

function formatUploadDateLabel(value) {
  if (!value) return null;
  return new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'long' });
}

function formatFinancialDocument(row, req, { includePreview = false } = {}) {
  const type = FINANCIAL_DOCUMENT_TYPES.find((item) => item.key === row.document_type) || null;
  const year = listFinancialYears(8).find((item) => item.key === row.financial_year)
    || (row.financial_year ? { key: row.financial_year, label: `FY ${row.financial_year}` } : null);
  const period = FINANCIAL_REPORTING_PERIODS.find((item) => item.key === row.reporting_period) || null;
  const preview = parseMeta(row.preview);
  const fileUrl = resolvePublicUploadUrl(row.document_url, req);

  const document = {
    id: Number(row.id),
    documentType: row.document_type || null,
    documentTypeLabel: type?.label || null,
    financialYear: row.financial_year,
    financialYearLabel: year?.label || null,
    reportingPeriod: row.reporting_period || null,
    reportingPeriodLabel: period?.label || null,
    fileName: row.file_name || null,
    fileSize: toNumber(row.file_size),
    fileSizeLabel: row.file_size ? formatFileSizeLabel(row.file_size) : null,
    uploadedAt: row.created_at || null,
    uploadedAtLabel: formatUploadDateLabel(row.created_at),
    fileUrl,
    audited: Boolean(row.audited),
    previewAvailable: Boolean(preview.parseable),
  };

  if (!includePreview) return document;

  return {
    ...document,
    preview: preview.parseable
      ? {
          title: type?.label || 'Financial Document',
          companyName: null,
          periodLabel: [year?.label, period?.label].filter(Boolean).join(' | '),
          audited: Boolean(row.audited),
          currency: preview.currency || 'INR',
          standard: preview.standard || 'Ind AS',
          sourceFileName: row.file_name || null,
          columns: preview.columns || ['PARTICULARS', 'AMOUNT (₹)'],
          rows: preview.rows || [],
          metrics: preview.metrics || null,
          note: 'Figures are in Indian Rupees (₹) following Ind AS. This is a read-only preview.',
          downloadUrl: fileUrl,
        }
      : {
          title: type?.label || 'Financial Document',
          periodLabel: [year?.label, period?.label].filter(Boolean).join(' | '),
          audited: Boolean(row.audited),
          sourceFileName: row.file_name || null,
          parseable: false,
          downloadUrl: fileUrl,
          note: 'Preview is available for Excel financial statements. Use Download to open this file.',
        },
  };
}

async function formatDebtStructure(corporate, meta, req) {
  const rows = await db('corporate_debt_documents')
    .where({ corporate_id: corporate.id })
    .whereNull('deleted_at')
    .orderBy('id', 'desc');

  const documents = rows.map((row) => formatDebtDocument(row, req));
  const byCategory = (key) => documents.filter((item) => item.category === key);
  const cibil = byCategory('cibil');

  return {
    complete: getDebtCompletion(meta),
    onboardingFinished: getDebtCompletion(meta),
    whyImportant: DEBT_WHY_IMPORTANT,
    cibil: {
      required: true,
      complete: cibil.length > 0,
      documents: cibil,
    },
    financialDocuments: {
      optional: true,
      documents: byCategory('financial'),
    },
    supportingDocuments: {
      optional: true,
      documents: byCategory('supporting'),
    },
    documents,
  };
}

function formatDebtDocument(row, req) {
  const category = DEBT_DOCUMENT_CATEGORIES.find((item) => item.key === row.category);
  const type = category?.types.find((item) => item.key === row.document_type) || null;

  return {
    id: Number(row.id),
    category: row.category,
    categoryLabel: category?.label || null,
    optional: Boolean(category?.optional),
    documentType: row.document_type,
    documentTypeLabel: row.label || type?.label || null,
    fileName: row.file_name || null,
    fileSize: toNumber(row.file_size),
    fileSizeLabel: row.file_size ? formatFileSizeLabel(row.file_size) : null,
    uploadedAt: row.created_at || null,
    uploadedAtLabel: formatUploadDateLabel(row.created_at),
    fileUrl: resolvePublicUploadUrl(row.file_url, req),
  };
}

async function getBusinessOverview({ userId, req }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  const meta = parseMeta(kycRequest.meta);

  return {
    ...buildTrackerFromContext(corporate, meta),
    businessOverview: await formatBusinessOverview(corporate, meta, req),
  };
}

async function saveAuthorizedCapital({ userId, payload, file, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  assertDocumentsComplete(meta);

  const numberOfShares = parseRequiredMoney(
    payload.numberOfShares ?? payload.authorizedShareCount,
    'numberOfShares'
  );
  const faceValuePerShare = parseRequiredMoney(
    payload.faceValuePerShare ?? payload.faceValue,
    'faceValuePerShare'
  );
  const amount =
    payload.amount !== undefined || payload.authorizedShareCapitalAmount !== undefined
      ? parseRequiredMoney(payload.amount ?? payload.authorizedShareCapitalAmount, 'amount')
      : roundMoney(numberOfShares * faceValuePerShare);
  const currency = normalizeCurrency(payload.currency);
  const paidUpAmount = toNumber(corporate.paid_up_share_amount);
  const paidUpShares = toNumber(corporate.paid_up_share_count);

  if (paidUpAmount !== null && paidUpAmount > amount) {
    throw new AppError(
      'Authorized share capital cannot be less than the paid-up share capital amount',
      400
    );
  }
  if (paidUpShares !== null && paidUpShares > numberOfShares) {
    throw new AppError(
      'Authorized shares cannot be less than the number of paid-up shares',
      400
    );
  }

  const updates = {
    authorized_share_amount: amount,
    authorized_share_count: numberOfShares,
    authorized_face_value: faceValuePerShare,
    authorized_currency: currency,
    updated_at: db.fn.now(),
  };

  if (file) {
    if (corporate.authorized_document_url) {
      deleteLocalOnboardingDocument(corporate.authorized_document_url);
    }
    updates.authorized_document_url = buildOnboardingDocumentUrl(req, file.filename);
  }

  await db('corporates').where({ id: corporate.id }).update(updates);

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: {
      stage: 'authorized_capital_saved',
      amount,
      documentUploaded: Boolean(file),
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  const updated = await db('corporates').where({ id: corporate.id }).first();
  return {
    ...buildTrackerFromContext(updated, meta),
    businessOverview: await formatBusinessOverview(updated, meta, req),
  };
}

async function savePaidUpCapital({ userId, payload, file, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  assertDocumentsComplete(meta);

  const authorizedShares = toNumber(corporate.authorized_share_count);
  const authorizedAmount = toNumber(corporate.authorized_share_amount);
  const faceValue = toNumber(corporate.authorized_face_value);

  if (authorizedShares === null && authorizedAmount === null) {
    throw new AppError('Please save Authorized Share Capital first', 400);
  }

  const numberOfShares = parseRequiredMoney(
    payload.numberOfShares ?? payload.paidUpShareCount,
    'numberOfShares'
  );
  const amount =
    payload.amount !== undefined || payload.paidUpShareCapitalAmount !== undefined
      ? parseRequiredMoney(payload.amount ?? payload.paidUpShareCapitalAmount, 'amount')
      : faceValue !== null
        ? roundMoney(numberOfShares * faceValue)
        : authorizedAmount !== null && authorizedShares
          ? roundMoney((numberOfShares / authorizedShares) * authorizedAmount)
          : parseRequiredMoney(payload.amount, 'amount');
  const currency = normalizeCurrency(payload.currency);

  if (authorizedAmount !== null && amount > authorizedAmount) {
    throw new AppError(
      'Paid-up share capital amount cannot be greater than authorized share capital amount',
      400
    );
  }

  if (authorizedShares !== null && numberOfShares > authorizedShares) {
    throw new AppError(
      'Number of paid-up shares cannot be greater than authorized shares',
      400
    );
  }

  const updates = {
    paid_up_share_amount: amount,
    paid_up_share_count: numberOfShares,
    paid_up_currency: currency,
    updated_at: db.fn.now(),
  };

  if (file) {
    if (corporate.paid_up_document_url) {
      deleteLocalOnboardingDocument(corporate.paid_up_document_url);
    }
    updates.paid_up_document_url = buildOnboardingDocumentUrl(req, file.filename);
  }

  await db('corporates').where({ id: corporate.id }).update(updates);

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: {
      stage: 'paid_up_capital_saved',
      amount,
      documentUploaded: Boolean(file),
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  const updated = await db('corporates').where({ id: corporate.id }).first();
  return {
    ...buildTrackerFromContext(updated, meta),
    businessOverview: await formatBusinessOverview(updated, meta, req),
  };
}

async function uploadCapitalDocument({ userId, file, kind, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  assertDocumentsComplete(meta);

  const normalizedKind = String(kind || '').trim().toLowerCase();
  if (!['authorized', 'paid_up', 'paid-up'].includes(normalizedKind)) {
    throw new AppError('kind must be authorized or paid_up', 400);
  }

  if (!file) {
    throw new AppError('file is required', 400);
  }

  const isAuthorized = normalizedKind === 'authorized';
  const column = isAuthorized ? 'authorized_document_url' : 'paid_up_document_url';

  if (corporate[column]) {
    deleteLocalOnboardingDocument(corporate[column]);
  }

  const fileUrl = buildOnboardingDocumentUrl(req, file.filename);
  await db('corporates')
    .where({ id: corporate.id })
    .update({
      [column]: fileUrl,
      updated_at: db.fn.now(),
    });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: isAuthorized ? 'authorized_capital_document' : 'paid_up_capital_document' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  const updated = await db('corporates').where({ id: corporate.id }).first();
  return {
    ...buildTrackerFromContext(updated, meta),
    kind: isAuthorized ? 'authorized' : 'paid_up',
    fileUrl: resolvePublicUploadUrl(fileUrl, req),
    businessOverview: await formatBusinessOverview(updated, meta, req),
  };
}

async function addShareholder({ userId, payload, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  assertDocumentsComplete(meta);

  const parsed = parseShareholderFields(payload || {});
  await assertShareholderPaidUpCap(corporate, parsed.totalPaidUpValue);

  const row = await db.transaction(async (trx) =>
    persistShareholder(trx, { corporate, userId, parsed })
  );

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'create',
    status: 'success',
    referenceId: row.id,
    referenceType: 'corporate_investor',
    meta: {
      stage: 'shareholder_added',
      investorId: row.investor_id,
      corporateInvestorId: row.id,
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildTrackerFromContext(corporate, meta),
    shareholder: formatShareholder(row),
    businessOverview: await formatBusinessOverview(corporate, meta, req),
  };
}

async function updateShareholder({ userId, shareholderId, payload, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  const existing = await db('corporate_investors')
    .where({ id: shareholderId, corporate_id: corporate.id })
    .whereNull('deleted_at')
    .first();

  if (!existing) {
    throw new AppError('Shareholder not found', 404);
  }

  const parsed = parseShareholderFields(payload || {});
  await assertShareholderPaidUpCap(corporate, parsed.totalPaidUpValue, existing.id);

  const row = await db.transaction(async (trx) =>
    persistShareholder(trx, { corporate, userId, parsed, existingId: existing.id })
  );

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'update',
    status: 'success',
    referenceId: row.id,
    referenceType: 'corporate_investor',
    meta: {
      stage: 'shareholder_updated',
      investorId: row.investor_id,
      corporateInvestorId: row.id,
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildTrackerFromContext(corporate, meta),
    shareholder: formatShareholder(row),
    businessOverview: await formatBusinessOverview(corporate, meta, req),
  };
}

async function uploadShareholders({ userId, file, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  assertDocumentsComplete(meta);

  if (!file) {
    throw new AppError('file is required', 400);
  }

  const rows = parseShareholderSpreadsheet(file);
  if (!rows.length) {
    throw new AppError('Shareholder file has no data rows', 400);
  }

  const pans = rows.map((row) => row.pan);
  if (new Set(pans).size !== pans.length) {
    throw new AppError('Shareholder file contains duplicate PAN numbers', 400);
  }

  const authorized = toNumber(corporate.authorized_share_amount);
  if (authorized === null) {
    throw new AppError('Please save Authorized Share Capital first', 400);
  }

  const importedPaidUp = rows.reduce((sum, row) => sum + row.totalPaidUpValue, 0);
  if (roundMoney(importedPaidUp) > authorized) {
    throw new AppError(
      'Total paid-up value of shareholders cannot be greater than authorized share capital',
      400
    );
  }

  const imported = await db.transaction(async (trx) => {
    const previous = await trx('corporate_investors')
      .where({ corporate_id: corporate.id })
      .whereNull('deleted_at');

    if (previous.length) {
      await trx('corporate_investors')
        .whereIn(
          'id',
          previous.map((row) => row.id)
        )
        .update({
          deleted_at: trx.fn.now(),
          updated_at: trx.fn.now(),
          updated_by: userId,
        });
    }

    const created = [];
    for (const parsed of rows) {
      created.push(await persistShareholder(trx, { corporate, userId, parsed }));
    }
    return created;
  });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'create',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'shareholders_uploaded', count: imported.length },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildTrackerFromContext(corporate, meta),
    imported: imported.length,
    shareholders: imported.map(formatShareholder),
    businessOverview: await formatBusinessOverview(corporate, meta, req),
  };
}

async function deleteShareholder({ userId, shareholderId, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  const row = await db('corporate_investors')
    .where({ id: shareholderId, corporate_id: corporate.id })
    .whereNull('deleted_at')
    .first();

  if (!row) {
    throw new AppError('Shareholder not found', 404);
  }

  await db('corporate_investors')
    .where({ id: row.id })
    .update({
      deleted_at: db.fn.now(),
      updated_at: db.fn.now(),
      updated_by: userId,
    });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'delete',
    status: 'success',
    referenceId: row.id,
    referenceType: 'corporate_investor',
    meta: { stage: 'shareholder_deleted', investorId: row.investor_id },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildTrackerFromContext(corporate, meta),
    deleted: true,
    businessOverview: await formatBusinessOverview(corporate, meta, req),
  };
}

async function completeBusinessOverview({ userId, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  assertDocumentsComplete(meta);

  const capital = await getCapitalSubSteps(corporate);
  if (!capital.authorizedDone) {
    throw new AppError('Please save Authorized Share Capital first', 400);
  }
  if (!capital.paidUpDone) {
    throw new AppError('Please save Paid-up Share Capital first', 400);
  }
  if (toNumber(corporate.paid_up_share_amount) > toNumber(corporate.authorized_share_amount)) {
    throw new AppError(
      'Paid-up share capital amount cannot be greater than authorized share capital amount',
      400
    );
  }
  if (!capital.shareholdersDone) {
    throw new AppError('Please add at least one shareholder', 400);
  }

  const shareholderPaidUp = capital.shareholders.reduce((sum, row) => {
    const paidUp = toNumber(row.total_paid_up_value);
    if (paidUp !== null) return sum + paidUp;
    const shares = toNumber(row.shares_held) || 0;
    const face = toNumber(row.face_value_per_share) || 0;
    return sum + roundMoney(shares * face);
  }, 0);

  if (roundMoney(shareholderPaidUp) > toNumber(corporate.authorized_share_amount)) {
    throw new AppError(
      'Total paid-up value of shareholders cannot be greater than authorized share capital',
      400
    );
  }

  await updateKycMeta(kycRequest.id, {
    businessOverviewComplete: true,
    businessOverviewCompletedAt: new Date().toISOString(),
  });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'business_overview_completed' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  const nextMeta = { ...meta, businessOverviewComplete: true };
  return {
    ...buildTrackerFromContext(corporate, nextMeta),
    businessOverview: await formatBusinessOverview(corporate, nextMeta, req),
  };
}

async function getFinancialInformation({ userId, req }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  const meta = parseMeta(kycRequest.meta);

  return {
    ...buildTrackerFromContext(corporate, meta),
    financialInformation: await formatFinancialInformation(corporate, meta, req),
  };
}

async function uploadFinancialDocument({ userId, payload, file, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  assertBusinessOverviewComplete(meta);

  if (!file) {
    throw new AppError('file is required', 400);
  }

  const documentType = String(payload.documentType || payload.type || '').trim().toLowerCase();
  const typeConfig = FINANCIAL_DOCUMENT_TYPES.find((item) => item.key === documentType);
  if (!typeConfig) {
    throw new AppError(
      `documentType must be one of: ${FINANCIAL_DOCUMENT_TYPES.map((item) => item.key).join(', ')}`,
      400
    );
  }

  const financialYear = String(payload.financialYear || payload.year || '').trim();
  const allowedYears = listFinancialYears(8).map((item) => item.key);
  if (!financialYear || !allowedYears.includes(financialYear)) {
    throw new AppError(`financialYear must be one of: ${allowedYears.join(', ')}`, 400);
  }

  const reportingPeriod = String(payload.reportingPeriod || payload.period || '').trim().toLowerCase();
  const periodConfig = FINANCIAL_REPORTING_PERIODS.find((item) => item.key === reportingPeriod);
  if (!periodConfig) {
    throw new AppError(
      `reportingPeriod must be one of: ${FINANCIAL_REPORTING_PERIODS.map((item) => item.key).join(', ')}`,
      400
    );
  }

  const audited =
    payload.audited !== undefined
      ? parseBoolean(payload.audited)
      : documentType === 'auditor_report' || documentType === 'annual_report';

  const ext = String(file.originalname || file.filename || '').toLowerCase();
  const canParse = /\.(xlsx|xls|csv)$/i.test(ext);
  const preview = canParse ? parseFinancialSpreadsheet(file.path) : null;

  const fileUrl = buildOnboardingFinancialUrl(req, file.filename);
  const [row] = await db('corporate_financials')
    .insert({
      corporate_id: corporate.id,
      financial_year: financialYear,
      document_type: documentType,
      reporting_period: reportingPeriod,
      document_url: fileUrl,
      file_name: file.originalname || file.filename,
      file_size: file.size || null,
      mime_type: file.mimetype || null,
      audited,
      preview: preview || null,
    })
    .returning('*');

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'create',
    status: 'success',
    referenceId: row.id,
    referenceType: 'corporate_financial',
    meta: { stage: 'financial_document_uploaded', documentType, financialYear, reportingPeriod },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildTrackerFromContext(corporate, meta),
    document: formatFinancialDocument(row, req, { includePreview: true }),
    financialInformation: await formatFinancialInformation(corporate, meta, req),
  };
}

async function getFinancialDocument({ userId, documentId, req }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  const meta = parseMeta(kycRequest.meta);

  const row = await db('corporate_financials')
    .where({ id: documentId, corporate_id: corporate.id })
    .whereNull('deleted_at')
    .first();

  if (!row) {
    throw new AppError('Financial document not found', 404);
  }

  return {
    ...buildTrackerFromContext(corporate, meta),
    document: formatFinancialDocument(row, req, { includePreview: true }),
  };
}

async function deleteFinancialDocument({ userId, documentId, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  const row = await db('corporate_financials')
    .where({ id: documentId, corporate_id: corporate.id })
    .whereNull('deleted_at')
    .first();

  if (!row) {
    throw new AppError('Financial document not found', 404);
  }

  deleteLocalOnboardingFinancial(row.document_url);

  await db('corporate_financials')
    .where({ id: row.id })
    .update({ deleted_at: db.fn.now(), updated_at: db.fn.now() });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'delete',
    status: 'success',
    referenceId: row.id,
    referenceType: 'corporate_financial',
    meta: { stage: 'financial_document_deleted' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildTrackerFromContext(corporate, meta),
    deleted: true,
    financialInformation: await formatFinancialInformation(corporate, meta, req),
  };
}

async function completeFinancialInformation({ userId, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  assertBusinessOverviewComplete(meta);

  const documentCount = await db('corporate_financials')
    .where({ corporate_id: corporate.id })
    .whereNull('deleted_at')
    .count('id as count')
    .first();

  if (!Number(documentCount?.count)) {
    throw new AppError('Please upload at least one financial document', 400);
  }

  await updateKycMeta(kycRequest.id, {
    financialsComplete: true,
    financialsCompletedAt: new Date().toISOString(),
  });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'financials_completed' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  const nextMeta = { ...meta, financialsComplete: true };
  return {
    ...buildTrackerFromContext(corporate, nextMeta),
    financialInformation: await formatFinancialInformation(corporate, nextMeta, req),
  };
}

async function getDebtStructure({ userId, req }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  const meta = parseMeta(kycRequest.meta);

  return {
    ...buildTrackerFromContext(corporate, meta),
    debtStructure: await formatDebtStructure(corporate, meta, req),
  };
}

async function uploadDebtDocument({ userId, payload, file, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  assertFinancialsComplete(meta);

  if (!file) {
    throw new AppError('file is required', 400);
  }

  const categoryKey = String(payload.category || '').trim().toLowerCase();
  const category = DEBT_DOCUMENT_CATEGORIES.find((item) => item.key === categoryKey);
  if (!category) {
    throw new AppError(
      `category must be one of: ${DEBT_DOCUMENT_CATEGORIES.map((item) => item.key).join(', ')}`,
      400
    );
  }

  const documentType = String(payload.documentType || payload.type || '').trim().toLowerCase()
    || (categoryKey === 'cibil' ? 'cibil_report' : '');
  const typeConfig = category.types.find((item) => item.key === documentType);
  if (!typeConfig) {
    throw new AppError(
      `documentType must be one of: ${category.types.map((item) => item.key).join(', ')}`,
      400
    );
  }

  const customLabel = String(payload.label || payload.documentName || '').trim();
  if (documentType === 'other' && !customLabel) {
    throw new AppError('Please specify the document name for Other', 400);
  }

  const fileUrl = buildOnboardingDebtUrl(req, file.filename);
  const [row] = await db('corporate_debt_documents')
    .insert({
      corporate_id: corporate.id,
      category: categoryKey,
      document_type: documentType,
      label: customLabel || typeConfig.label,
      file_url: fileUrl,
      file_name: file.originalname || file.filename,
      file_size: file.size || null,
      mime_type: file.mimetype || null,
    })
    .returning('*');

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'create',
    status: 'success',
    referenceId: row.id,
    referenceType: 'corporate_debt_document',
    meta: { stage: 'debt_document_uploaded', category: categoryKey, documentType },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildTrackerFromContext(corporate, meta),
    document: formatDebtDocument(row, req),
    debtStructure: await formatDebtStructure(corporate, meta, req),
  };
}

async function deleteDebtDocument({ userId, documentId, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  const row = await db('corporate_debt_documents')
    .where({ id: documentId, corporate_id: corporate.id })
    .whereNull('deleted_at')
    .first();

  if (!row) {
    throw new AppError('Document not found', 404);
  }

  deleteLocalOnboardingDebt(row.file_url);

  await db('corporate_debt_documents')
    .where({ id: row.id })
    .update({ deleted_at: db.fn.now(), updated_at: db.fn.now() });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'delete',
    status: 'success',
    referenceId: row.id,
    referenceType: 'corporate_debt_document',
    meta: { stage: 'debt_document_deleted', category: row.category },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildTrackerFromContext(corporate, meta),
    deleted: true,
    debtStructure: await formatDebtStructure(corporate, meta, req),
  };
}

async function completeDebtStructure({ userId, req, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertOnboardingEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);
  assertFinancialsComplete(meta);

  const cibil = await db('corporate_debt_documents')
    .where({ corporate_id: corporate.id, category: 'cibil' })
    .whereNull('deleted_at')
    .first();

  if (!cibil) {
    throw new AppError('Please upload the CIBIL report', 400);
  }

  const nextStep = Math.max(corporate.kyc_step, KYC_STEP.SUBMITTED);
  await db('corporates')
    .where({ id: corporate.id })
    .update({
      kyc_step: nextStep,
      is_profile_verified: true,
      updated_at: db.fn.now(),
    });

  await db('kyc_requests')
    .where({ id: kycRequest.id })
    .update({
      status: 'submitted',
      updated_at: db.fn.now(),
    });

  await updateKycMeta(kycRequest.id, {
    debtComplete: true,
    debtCompletedAt: new Date().toISOString(),
    onboardingComplete: true,
    onboardingCompletedAt: new Date().toISOString(),
  });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'onboarding',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'debt_completed' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  const nextCorporate = { ...corporate, kyc_step: nextStep };
  const nextMeta = { ...meta, debtComplete: true, onboardingComplete: true };
  return {
    ...buildTrackerFromContext(nextCorporate, nextMeta),
    onboardingComplete: true,
    debtStructure: await formatDebtStructure(nextCorporate, nextMeta, req),
  };
}

module.exports = {
  loadCorporateContext,
  parseMeta,
  updateKycMeta,
  classifyRegistrationNumber,
  persistCinCompanyDetails,
  persistGstCompany,
  getProfileSubSteps,
  getStatus,
  buildTrackerFromContext,
  getTrackerForCorporate,
  verifyPan,
  saveOwner,
  initializeDigilocker,
  completeDigilocker,
  handleDigilockerWebhook,
  uploadESignature,
  uploadOrganizationDocument,
  deleteOrganizationDocument,
  deleteOtherOrganizationDocument,
  completeOrganizationDocuments,
  listOnboardingMasters,
  saveCompanyProfile,
  saveCompanyRegistration,
  saveCompanyProfileBranding,
  saveCompanyProfileInformation,
  saveCompanyProfileContact,
  saveCompanyProfileShowcase,
  uploadCompanyProfileMedia,
  completeCompanyProfile,
  getBusinessOverview,
  saveAuthorizedCapital,
  savePaidUpCapital,
  uploadCapitalDocument,
  getShareholderTemplateCsv,
  getShareholderTemplateXlsx,
  addShareholder,
  updateShareholder,
  uploadShareholders,
  deleteShareholder,
  completeBusinessOverview,
  getFinancialInformation,
  uploadFinancialDocument,
  getFinancialDocument,
  deleteFinancialDocument,
  completeFinancialInformation,
  getDebtStructure,
  uploadDebtDocument,
  deleteDebtDocument,
  completeDebtStructure,
};
