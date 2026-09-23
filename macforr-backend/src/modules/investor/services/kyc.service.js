const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { createAuditLog } = require('../../../shared/utils/auditLogger');
const surepassService = require('../../../shared/services/surepass.service');
const {
  buildInvestorKycCmlUrl,
  deleteLocalInvestorKycCml,
  buildInvestorKycCoiUrl,
  deleteLocalInvestorKycCoi,
  resolvePublicUploadUrl,
} = require('../../../shared/middlewares/upload.middleware');
const {
  KYC_STEP,
  ANNUAL_INCOME_OPTIONS,
  OCCUPATION_OPTIONS,
  getKycFlow,
  getKycStepsForFlow,
} = require('../constants/kycSteps');
const { SIGNUP_STEP } = require('../constants/signupSteps');

function parseMeta(meta) {
  if (!meta) return {};
  if (typeof meta === 'object') return meta;
  try {
    return JSON.parse(meta);
  } catch {
    return {};
  }
}

function maskAccountNumber(accountNumber) {
  const digits = String(accountNumber || '').replace(/\D/g, '');
  if (digits.length <= 4) return digits || null;
  return `${'X'.repeat(Math.max(digits.length - 4, 0))}${digits.slice(-4)}`;
}

function buildBankFromVerification(verification) {
  return {
    verified: true,
    accountNumberMasked: maskAccountNumber(verification.accountNumber),
    ifsc: verification.ifsc,
    fullName: verification.fullName || null,
    micr: verification.ifscDetails?.micr || null,
    branch: verification.ifscDetails?.branch || null,
    bankName: verification.ifscDetails?.bank || null,
    city: verification.ifscDetails?.city || null,
    state: verification.ifscDetails?.state || null,
    impsRefNo: verification.impsRefNo || null,
    clientId: verification.clientId || null,
    ifscDetails: verification.ifscDetails || null,
    source: verification.source || 'surepass',
    verifiedAt: new Date().toISOString(),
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
  if (process.env.SUREPASS_INVESTOR_DIGILOCKER_WEBHOOK_URL) {
    return process.env.SUREPASS_INVESTOR_DIGILOCKER_WEBHOOK_URL.replace(/\/$/, '');
  }

  const publicBase = String(process.env.APP_PUBLIC_URL || '').replace(/\/$/, '');
  if (!publicBase) {
    return null;
  }

  return `${publicBase}/api/investor/kyc/aadhaar/digilocker/webhook`;
}

function getStepCompletion(meta, investor, flow) {
  const aadhaar = Boolean(meta.aadhaarVerified || investor.aadhaar);
  const coi = Boolean(
    meta.coi?.fileUrl && meta.coi?.signatureUrl && meta.authorizedPerson?.fullName
  );
  const bank = Boolean(meta.bank?.verified);
  const demat = Boolean(meta.demat?.verified);
  const profile = Boolean(meta.profile?.annualIncome && meta.profile?.occupation);
  const completed = Boolean(meta.kycCompleted) || investor.kyc_status === 'approved';

  if (flow === 'company') {
    return { aadhaar, coi, bank, demat, completed };
  }

  return { aadhaar, bank, demat, profile, completed };
}

function resolveCurrentStep(completion, flow) {
  if (completion.completed) return KYC_STEP.COMPLETED;
  if (!completion.aadhaar) return KYC_STEP.AADHAAR;

  if (flow === 'company') {
    if (!completion.coi) return KYC_STEP.COI;
    if (!completion.bank) return KYC_STEP.BANK;
    if (!completion.demat) return KYC_STEP.DEMAT;
    return KYC_STEP.COMPLETED;
  }

  if (!completion.bank) return KYC_STEP.BANK;
  if (!completion.demat) return KYC_STEP.DEMAT;
  if (!completion.profile) return KYC_STEP.PROFILE;
  return KYC_STEP.COMPLETED;
}

function buildTracker(meta, investor, req) {
  const flow = getKycFlow(investor.pan_type);
  const stepsDef = getKycStepsForFlow(flow);
  const completion = getStepCompletion(meta, investor, flow);
  const currentStep = resolveCurrentStep(completion, flow);
  const completedCount = stepsDef.filter((step) => completion[step.key]).length;

  const tracker = {
    flow,
    panType: investor.pan_type || null,
    kycStatus: investor.kyc_status || 'pending',
    currentStep,
    totalSteps: stepsDef.length,
    completedSteps: completedCount,
    progressPercent: Math.round((completedCount / stepsDef.length) * 100),
    steps: stepsDef.map((step) => ({
      key: step.key,
      label: step.label,
      complete: Boolean(completion[step.key]),
    })),
    aadhaar: {
      verified: Boolean(completion.aadhaar),
      masked: investor.aadhaar || meta.aadhaarDetails?.maskedAadhaar || null,
      details: meta.aadhaarDetails || null,
    },
    bank: meta.bank
      ? {
          verified: Boolean(meta.bank.verified),
          accountNumberMasked: meta.bank.accountNumberMasked || null,
          ifsc: meta.bank.ifsc || null,
          fullName: meta.bank.fullName || null,
          micr: meta.bank.micr || null,
          branch: meta.bank.branch || null,
          bankName: meta.bank.bankName || null,
          verifiedAt: meta.bank.verifiedAt || null,
        }
      : null,
    demat: meta.demat
      ? {
          verified: Boolean(meta.demat.verified),
          dematAccountNumber: meta.demat.dematAccountNumber || null,
          cmlUrl: resolvePublicUploadUrl(meta.demat.cmlUrl, req),
          kraAuthority: meta.demat.kraAuthority || null,
          kraStatus: meta.demat.kraStatus ?? null,
          documentLink: meta.demat.documentLink || null,
          verifiedAt: meta.demat.verifiedAt || null,
        }
      : null,
  };

  if (flow === 'company') {
    tracker.coi = meta.coi
      ? {
          uploaded: Boolean(meta.coi.fileUrl),
          fileUrl: resolvePublicUploadUrl(meta.coi.fileUrl, req),
          fileName: meta.coi.fileName || null,
          signatureUrl: resolvePublicUploadUrl(meta.coi.signatureUrl, req),
          signatureFileName: meta.coi.signatureFileName || null,
          uploadedAt: meta.coi.uploadedAt || null,
        }
      : null;
    tracker.authorizedPerson = meta.authorizedPerson || null;
    tracker.isSebiRegistered = Boolean(meta.isSebiRegistered);
  } else {
    tracker.profile = meta.profile || null;
  }

  return tracker;
}

async function updateKycMeta(kycRequestId, patch) {
  const row = await db('kyc_requests').where({ id: kycRequestId }).whereNull('deleted_at').first();
  if (!row) {
    throw new AppError('KYC request not found', 404);
  }

  const nextMeta = { ...parseMeta(row.meta), ...patch };

  await db('kyc_requests')
    .where({ id: kycRequestId })
    .update({
      meta: JSON.stringify(nextMeta),
      updated_at: db.fn.now(),
    });

  return nextMeta;
}

async function loadInvestorKycContext(userId) {
  const user = await db('users')
    .where({ id: userId, role: 'investor' })
    .whereNull('deleted_at')
    .first();

  if (!user) {
    throw new AppError('Investor user not found', 404);
  }

  if (user.status && user.status !== 'active') {
    throw new AppError('User account is not active', 403);
  }

  const investor = await db('investors')
    .where({ user_id: user.id })
    .whereNull('deleted_at')
    .first();

  if (!investor) {
    throw new AppError('Investor profile not found', 404);
  }

  if (investor.signup_step < SIGNUP_STEP.COMPLETED) {
    throw new AppError('Please complete signup before starting KYC', 400);
  }

  if (!['individual', 'company'].includes(investor.pan_type)) {
    throw new AppError('Complete PAN verification during signup before starting KYC', 400);
  }

  const flow = getKycFlow(investor.pan_type);

  let kycRequest = await db('kyc_requests')
    .where({ user_id: user.id, user_type: 'investor' })
    .whereNull('deleted_at')
    .orderBy('id', 'desc')
    .first();

  if (!kycRequest) {
    const inserted = await db('kyc_requests')
      .insert({
        user_id: user.id,
        user_type: 'investor',
        kyc_type: 'full',
        status: 'draft',
        meta: JSON.stringify({ flow }),
      })
      .returning(['id', 'user_id', 'user_type', 'status', 'meta']);

    kycRequest = inserted[0];
  }

  return {
    user,
    investor,
    kycRequest,
    meta: parseMeta(kycRequest.meta),
    flow,
  };
}

async function getStatus({ userId, req }) {
  const { investor, meta } = await loadInvestorKycContext(userId);
  return buildTracker(meta, investor, req);
}

async function listMasters() {
  return {
    annualIncomeOptions: ANNUAL_INCOME_OPTIONS,
    occupationOptions: OCCUPATION_OPTIONS,
  };
}

async function initializeDigilocker({ userId, redirectUrl, skipMainScreen, context }) {
  const { investor, kycRequest, meta } = await loadInvestorKycContext(userId);

  if (meta.aadhaarVerified || investor.aadhaar) {
    throw new AppError('Aadhaar is already verified', 409);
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
    userRole: 'investor',
    module: 'kyc',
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

async function persistAadhaarVerification({ investor, kycRequest, aadhaar, userId, context, req }) {
  const meta = parseMeta(kycRequest.meta);
  const aadhaarMasked = aadhaar.maskedAadhaar || investor.aadhaar || null;

  await db.transaction(async (trx) => {
    await trx('investors')
      .where({ id: investor.id })
      .update({
        aadhaar: aadhaarMasked,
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
    zip: aadhaar.zip || null,
    address: aadhaar.address || null,
    clientId: aadhaar.clientId || null,
  };

  const nextMeta = await updateKycMeta(kycRequest.id, {
    aadhaarVerified: true,
    aadhaarVerifiedAt: new Date().toISOString(),
    aadhaarDetails,
  });

  await createAuditLog({
    userId,
    userRole: 'investor',
    module: 'kyc',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'aadhaar_verified', clientId: aadhaar.clientId || null },
    ipAddress: context?.ipAddress || null,
    userAgent: context?.userAgent || null,
  });

  const nextInvestor = { ...investor, aadhaar: aadhaarMasked };
  const flow = getKycFlow(investor.pan_type);
  return {
    ...buildTracker(nextMeta, nextInvestor, req),
    aadhaarVerified: true,
    aadhaarMasked,
    aadhaarDetails,
    nextStep: flow === 'company' ? KYC_STEP.COI : KYC_STEP.BANK,
  };
}

async function completeDigilocker({ userId, clientId, context, req }) {
  const { investor, kycRequest, meta } = await loadInvestorKycContext(userId);

  if (meta.aadhaarVerified || investor.aadhaar) {
    const flow = getKycFlow(investor.pan_type);
    return {
      ...buildTracker(meta, investor, req),
      aadhaarVerified: true,
      alreadyVerified: true,
      nextStep: resolveCurrentStep(getStepCompletion(meta, investor, flow), flow),
    };
  }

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
    investor,
    kycRequest,
    aadhaar,
    userId,
    context,
    req,
  });
}

async function handleDigilockerWebhook({ clientId, status, context }) {
  const normalizedClientId = assertDigilockerClientId(clientId);

  if (String(status || '').toLowerCase() !== 'success') {
    return { processed: false, reason: 'not_success' };
  }

  const requests = await db('kyc_requests')
    .where({ user_type: 'investor' })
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

  const investor = await db('investors')
    .where({ user_id: kycRequest.user_id })
    .whereNull('deleted_at')
    .first();

  if (!investor) {
    throw new AppError('Investor profile not found', 404);
  }

  const meta = parseMeta(kycRequest.meta);
  if (meta.aadhaarVerified || investor.aadhaar) {
    return { processed: true, alreadyVerified: true };
  }

  const aadhaar = await surepassService.downloadAadhaar(normalizedClientId);
  await persistAadhaarVerification({
    investor,
    kycRequest,
    aadhaar,
    userId: kycRequest.user_id,
    context,
  });

  return { processed: true };
}

function parseBooleanFlag(value) {
  if (value === true || value === false) return value;
  const normalized = String(value || '').trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
  if (['0', 'false', 'no', 'off', ''].includes(normalized)) return false;
  return Boolean(value);
}

function normalizeMobile(mobile) {
  const digits = String(mobile || '').replace(/\D/g, '');
  if (!digits || digits.length < 10) {
    throw new AppError('Valid mobile number is required', 400);
  }
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function normalizeEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized.includes('@')) {
    throw new AppError('Valid email address is required', 400);
  }
  return normalized;
}

async function uploadCoi({
  userId,
  file,
  signatureFile,
  fullName,
  mobile,
  email,
  isSebiRegistered,
  req,
  context,
}) {
  const { investor, kycRequest, meta, flow } = await loadInvestorKycContext(userId);

  if (flow !== 'company') {
    throw new AppError('COI upload is only available for company KYC', 400);
  }

  if (!meta.aadhaarVerified && !investor.aadhaar) {
    throw new AppError('Please verify Aadhaar first', 400);
  }

  if (!file) {
    throw new AppError('COI file is required (PDF, JPEG, or PNG, max 10MB)', 400);
  }

  if (!signatureFile) {
    throw new AppError('Authorized person signature is required (JPEG, PNG, or WebP)', 400);
  }

  const trimmedName = String(fullName || '').trim();
  if (!trimmedName) {
    throw new AppError('Authorized person fullName is required', 400);
  }

  const normalizedMobile = normalizeMobile(mobile);
  const normalizedEmail = normalizeEmail(email);
  const sebiRegistered = parseBooleanFlag(isSebiRegistered);

  if (meta.coi?.fileUrl) {
    deleteLocalInvestorKycCoi(meta.coi.fileUrl);
  }
  if (meta.coi?.signatureUrl) {
    deleteLocalInvestorKycCoi(meta.coi.signatureUrl);
  }

  const fileUrl = buildInvestorKycCoiUrl(req, file.filename);
  const signatureUrl = buildInvestorKycCoiUrl(req, signatureFile.filename);

  const authorizedPerson = {
    fullName: trimmedName,
    mobile: normalizedMobile,
    email: normalizedEmail,
  };

  const coi = {
    fileUrl,
    fileName: file.originalname || file.filename,
    signatureUrl,
    signatureFileName: signatureFile.originalname || signatureFile.filename,
    uploadedAt: new Date().toISOString(),
  };

  await db.transaction(async (trx) => {
    await trx('kyc_documents')
      .where({ kyc_request_id: kycRequest.id, document_type: 'incorporation' })
      .whereNull('deleted_at')
      .update({ deleted_at: trx.fn.now() });

    await trx('kyc_documents').insert({
      kyc_request_id: kycRequest.id,
      document_type: 'incorporation',
      document_number: null,
      file_url: fileUrl,
      status: 'approved',
    });
  });

  const nextMeta = await updateKycMeta(kycRequest.id, {
    coi,
    authorizedPerson,
    isSebiRegistered: sebiRegistered,
  });

  await createAuditLog({
    userId,
    userRole: 'investor',
    module: 'kyc',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: {
      stage: 'coi_uploaded',
      isSebiRegistered: sebiRegistered,
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildTracker(nextMeta, investor, req),
    coi: {
      ...coi,
      fileUrl: resolvePublicUploadUrl(fileUrl, req),
      signatureUrl: resolvePublicUploadUrl(signatureUrl, req),
    },
    authorizedPerson,
    isSebiRegistered: sebiRegistered,
    nextStep: KYC_STEP.BANK,
  };
}

async function verifyBankAccount({
  userId,
  accountNumber,
  ifsc,
  context,
  requireKycPrerequisites = true,
}) {
  const { investor, kycRequest, meta, flow } = await loadInvestorKycContext(userId);

  if (requireKycPrerequisites) {
    if (!meta.aadhaarVerified && !investor.aadhaar) {
      throw new AppError('Please verify Aadhaar first', 400);
    }

    if (flow === 'company' && !(meta.coi?.fileUrl && meta.coi?.signatureUrl)) {
      throw new AppError('Please upload COI and authorized person signature first', 400);
    }
  }

  const verification = await surepassService.bankVerify({ accountNumber, ifsc });
  const bank = buildBankFromVerification(verification);

  const nextMeta = await updateKycMeta(kycRequest.id, { bank });

  await createAuditLog({
    userId,
    userRole: 'investor',
    module: requireKycPrerequisites ? 'kyc' : 'profile',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: {
      stage: requireKycPrerequisites ? 'bank_verified' : 'bank_changed',
      ifsc: bank.ifsc,
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    bank,
    nextMeta,
    investor,
    kycRequest,
    flow,
  };
}

async function verifyBank({ userId, accountNumber, ifsc, context, req }) {
  const { bank, nextMeta, investor } = await verifyBankAccount({
    userId,
    accountNumber,
    ifsc,
    context,
    requireKycPrerequisites: true,
  });

  return {
    ...buildTracker(nextMeta, investor, req),
    bank,
    nextStep: KYC_STEP.DEMAT,
  };
}

async function changeBankAccount({ userId, accountNumber, ifsc, context, req }) {
  const { meta } = await loadInvestorKycContext(userId);

  if (!meta.bank?.verified) {
    throw new AppError('Link a bank account during KYC before changing it from profile settings', 400);
  }

  const { bank, nextMeta, investor } = await verifyBankAccount({
    userId,
    accountNumber,
    ifsc,
    context,
    requireKycPrerequisites: false,
  });

  return {
    bankAccount: formatBankAccountBlock(bank),
    bank,
    kycStatus: investor.kyc_status || 'pending',
    currentStep: buildTracker(nextMeta, investor, req).currentStep,
  };
}

function formatBankAccountBlock(bank) {
  if (!bank?.verified) {
    return {
      key: 'bankAccount',
      title: 'Bank Account',
      subtitle: 'Linked bank details',
      linked: false,
      accountNumberMasked: null,
      ifsc: null,
      bankName: null,
      branch: null,
      fullName: null,
      city: null,
      state: null,
      verifiedAt: null,
    };
  }

  return {
    key: 'bankAccount',
    title: 'Bank Account',
    subtitle: 'Linked bank details',
    linked: true,
    accountNumberMasked: bank.accountNumberMasked || null,
    ifsc: bank.ifsc || null,
    bankName: bank.bankName || null,
    branch: bank.branch || null,
    fullName: bank.fullName || null,
    city: bank.city || null,
    state: bank.state || null,
    verifiedAt: bank.verifiedAt || null,
  };
}

async function markCompanyKycComplete({ investor, kycRequest, metaPatch, userId, context }) {
  await db('investors')
    .where({ id: investor.id })
    .update({
      kyc_status: 'approved',
      updated_at: db.fn.now(),
    });

  await db('kyc_requests')
    .where({ id: kycRequest.id })
    .update({
      status: 'approved',
      verified_at: db.fn.now(),
      updated_at: db.fn.now(),
    });

  return updateKycMeta(kycRequest.id, {
    ...metaPatch,
    kycCompleted: true,
    completedAt: new Date().toISOString(),
  });
}

async function verifyDemat({
  userId,
  dematAccountNumber,
  confirmDematAccountNumber,
  consent,
  dob: dobInput,
  file,
  req,
  context,
}) {
  const { investor, kycRequest, meta, flow } = await loadInvestorKycContext(userId);

  if (!meta.bank?.verified) {
    throw new AppError('Please verify bank account first', 400);
  }

  const dematNumber = String(dematAccountNumber || '').replace(/\s+/g, '').trim();
  const confirmNumber = String(confirmDematAccountNumber || '').replace(/\s+/g, '').trim();

  if (!dematNumber) {
    throw new AppError('dematAccountNumber is required', 400);
  }

  if (dematNumber !== confirmNumber) {
    throw new AppError('Demat account numbers do not match', 400);
  }

  if (consent !== true && String(consent).toLowerCase() !== 'true') {
    throw new AppError('consent must be true', 400);
  }

  if (!file) {
    throw new AppError('CML file is required (JPEG or PDF, max 5MB)', 400);
  }

  if (!investor.pan) {
    throw new AppError('PAN from signup is required for demat KRA verification', 400);
  }

  let dob = null;
  if (investor.dob) {
    dob =
      investor.dob instanceof Date
        ? investor.dob.toISOString().slice(0, 10)
        : String(investor.dob).slice(0, 10);
  } else if (dobInput) {
    const parsed = new Date(dobInput);
    if (Number.isNaN(parsed.getTime())) {
      throw new AppError('Invalid date of birth', 400);
    }
    dob = parsed.toISOString().slice(0, 10);
  }

  if (!dob) {
    throw new AppError(
      flow === 'company'
        ? 'dob is required for company demat KRA verification (send dob in the form)'
        : 'PAN and DOB from signup are required for demat KRA verification',
      400
    );
  }

  const kra = await surepassService.pullKra({
    pan: investor.pan,
    dob,
  });

  if (meta.demat?.cmlUrl) {
    deleteLocalInvestorKycCml(meta.demat.cmlUrl);
  }

  const cmlUrl = buildInvestorKycCmlUrl(req, file.filename);

  const demat = {
    verified: true,
    dematAccountNumber: dematNumber,
    cmlUrl,
    cmlFileName: file.originalname || file.filename,
    kraAuthority: kra.kraAuthority || null,
    kraStatus: kra.kraStatus,
    documentLink: kra.documentLink || null,
    clientId: kra.clientId || null,
    source: kra.source || 'surepass',
    verifiedAt: new Date().toISOString(),
  };

  let nextMeta;
  let nextInvestor = investor;

  if (flow === 'company') {
    nextMeta = await markCompanyKycComplete({
      investor,
      kycRequest,
      metaPatch: { demat },
      userId,
      context,
    });
    nextInvestor = { ...investor, kyc_status: 'approved' };
  } else {
    nextMeta = await updateKycMeta(kycRequest.id, { demat });
  }

  await createAuditLog({
    userId,
    userRole: 'investor',
    module: 'kyc',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: {
      stage: flow === 'company' ? 'company_kyc_completed' : 'demat_verified',
      kraAuthority: demat.kraAuthority,
    },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildTracker(nextMeta, nextInvestor, req),
    demat: {
      ...demat,
      cmlUrl: resolvePublicUploadUrl(cmlUrl, req),
    },
    nextStep: flow === 'company' ? KYC_STEP.COMPLETED : KYC_STEP.PROFILE,
  };
}

async function saveProfile({ userId, annualIncome, occupation, context, req }) {
  const { investor, kycRequest, meta, flow } = await loadInvestorKycContext(userId);

  if (flow !== 'individual') {
    throw new AppError('Profile step is only available for individual KYC', 400);
  }

  if (!meta.demat?.verified) {
    throw new AppError('Please complete demat verification first', 400);
  }

  const income = String(annualIncome || '').trim();
  const job = String(occupation || '').trim();

  if (!ANNUAL_INCOME_OPTIONS.includes(income)) {
    throw new AppError(
      `annualIncome must be one of: ${ANNUAL_INCOME_OPTIONS.join(', ')}`,
      400
    );
  }

  if (!OCCUPATION_OPTIONS.includes(job)) {
    throw new AppError(`occupation must be one of: ${OCCUPATION_OPTIONS.join(', ')}`, 400);
  }

  const profile = {
    annualIncome: income,
    occupation: job,
    savedAt: new Date().toISOString(),
  };

  await db('investors')
    .where({ id: investor.id })
    .update({
      kyc_status: 'approved',
      updated_at: db.fn.now(),
    });

  await db('kyc_requests')
    .where({ id: kycRequest.id })
    .update({
      status: 'approved',
      verified_at: db.fn.now(),
      updated_at: db.fn.now(),
    });

  const nextMeta = await updateKycMeta(kycRequest.id, {
    profile,
    kycCompleted: true,
    completedAt: new Date().toISOString(),
  });

  await createAuditLog({
    userId,
    userRole: 'investor',
    module: 'kyc',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'kyc_completed', annualIncome: income, occupation: job },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  const nextInvestor = { ...investor, kyc_status: 'approved' };

  return {
    ...buildTracker(nextMeta, nextInvestor, req),
    profile,
    nextStep: KYC_STEP.COMPLETED,
  };
}

module.exports = {
  getStatus,
  listMasters,
  initializeDigilocker,
  completeDigilocker,
  handleDigilockerWebhook,
  uploadCoi,
  verifyBank,
  changeBankAccount,
  formatBankAccountBlock,
  verifyDemat,
  saveProfile,
  parseMeta,
  loadInvestorKycContext,
};
