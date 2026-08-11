const bcrypt = require('bcrypt');
const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const { createAuditLog } = require('../../../shared/utils/auditLogger');
const {
  KYC_STEP,
  KYC_STEP_LABELS,
  OTP_PURPOSE,
  REQUIRED_DOCUMENT_TYPES,
} = require('../constants/kycSteps');
const {
  isAuthDevBypassEnabled,
  matchesDevOtp,
  resolveOtpToIssue,
  getDevOtp,
} = require('../../../shared/utils/authDevBypass');

const OTP_EXPIRY_MINUTES = Number(process.env.OTP_EXPIRES_MINUTES || 10);
const TOTAL_KYC_STEPS = KYC_STEP.SUBMITTED;

function normalizePhone(phone) {
  const digits = String(phone || '').replace(/\D/g, '');

  if (!digits || digits.length < 10) {
    throw new AppError('Valid mobile number is required', 400);
  }

  return digits;
}

function validatePan(pan) {
  const normalized = String(pan || '').trim().toUpperCase();

  if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(normalized)) {
    throw new AppError('Invalid PAN format', 400);
  }

  return normalized;
}

function maskAadhaar(aadhaar) {
  const digits = String(aadhaar || '').replace(/\D/g, '');

  if (digits.length !== 12) {
    throw new AppError('Aadhaar must be 12 digits', 400);
  }

  return `XXXX-XXXX-${digits.slice(-4)}`;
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

function buildProgress(kycStep) {
  const clampedStep = Math.min(Math.max(kycStep, 0), TOTAL_KYC_STEPS);
  return {
    kycStep: clampedStep,
    totalSteps: TOTAL_KYC_STEPS,
    completionPercentage: Math.round((clampedStep / TOTAL_KYC_STEPS) * 100),
    nextStep: KYC_STEP_LABELS[clampedStep] || 'aadhaar',
    isSubmitted: clampedStep >= KYC_STEP.SUBMITTED,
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

function assertKycEditable(corporate, kycRequest) {
  if (corporate.kyc_status === 'approved') {
    throw new AppError('KYC is already approved', 409);
  }

  if (kycRequest.status === 'submitted' || kycRequest.status === 'under_review') {
    throw new AppError('KYC is under review and cannot be modified', 409);
  }
}

function assertStepReached(currentStep, requiredStep, message) {
  if (currentStep < requiredStep) {
    throw new AppError(message, 400);
  }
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

async function issueOtp({ userId, identifier, purpose }) {
  const otp = resolveOtpToIssue();
  const hashedOtp = await bcrypt.hash(otp, 10);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);
  const normalizedIdentifier = String(identifier).trim();

  await db.transaction(async (trx) => {
    await trx('auth_otps')
      .where({ user_id: userId, purpose })
      .whereNull('used_at')
      .del();

    await trx('auth_otps').insert({
      user_id: userId,
      purpose,
      channel: 'phone',
      identifier: normalizedIdentifier,
      otp: hashedOtp,
      expires_at: expiresAt,
    });
  });

  const response = {
    message: 'OTP sent successfully',
    expiresAt,
  };

  if (process.env.NODE_ENV !== 'production' || isAuthDevBypassEnabled()) {
    response.otp = otp;
  }

  if (isAuthDevBypassEnabled()) {
    response.devBypass = true;
    response.devOtpHint = getDevOtp();
  }

  return response;
}

async function verifyStoredOtp({ userId, identifier, otp, purpose }) {
  const normalizedIdentifier = String(identifier).trim();
  const isDevOtp = matchesDevOtp(otp);

  const otpRecord = await db('auth_otps')
    .where({ user_id: userId, purpose, identifier: normalizedIdentifier })
    .whereNull('used_at')
    .orderBy('id', 'desc')
    .first();

  if (!otpRecord && !isDevOtp) {
    throw new AppError('OTP not found. Please request a new OTP', 404);
  }

  if (otpRecord && new Date(otpRecord.expires_at) < new Date() && !isDevOtp) {
    throw new AppError('OTP has expired. Please request a new OTP', 400);
  }

  const isOtpValid =
    isDevOtp || (otpRecord ? await bcrypt.compare(String(otp), otpRecord.otp) : false);

  if (!isOtpValid) {
    throw new AppError('Invalid OTP', 401);
  }

  if (otpRecord) {
    await db('auth_otps')
      .where({ id: otpRecord.id })
      .update({ used_at: db.fn.now(), updated_at: db.fn.now() });
  }
}

async function stubPanLookup(pan) {
  return {
    pan,
    name: 'Verified Entity Name',
    status: 'valid',
    source: 'stub',
  };
}

async function getStatus({ userId }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  const meta = parseMeta(kycRequest.meta);

  const directors = await db('corporate_directors')
    .where({ corporate_id: corporate.id })
    .whereNull('deleted_at')
    .orderBy('id', 'asc');

  const documents = await db('kyc_documents')
    .where({ kyc_request_id: kycRequest.id })
    .whereNull('deleted_at')
    .orderBy('id', 'asc');

  return {
    ...buildProgress(corporate.kyc_step),
    kycStatus: corporate.kyc_status,
    requestStatus: kycRequest.status,
    rejectionReason: kycRequest.rejection_reason || null,
    aadhaarVerified: Boolean(corporate.aadhaar_masked),
    aadhaarMasked: corporate.aadhaar_masked,
    pan: corporate.pan,
    panVerified: Boolean(meta.panVerified),
    directorsCount: directors.length,
    documentsCount: documents.length,
    authorizedPerson: meta.authorizedPerson || null,
    bank: meta.bank || null,
    demat: meta.demat || null,
    directors,
    documents,
  };
}

async function sendAadhaarOtp({ userId, mobile, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertKycEditable(corporate, kycRequest);

  const normalizedMobile = normalizePhone(mobile);
  const otpPayload = await issueOtp({
    userId,
    identifier: normalizedMobile,
    purpose: OTP_PURPOSE.KYC_AADHAAR,
  });

  await updateKycMeta(kycRequest.id, {
    aadhaarMobile: normalizedMobile,
  });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'kyc',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'aadhaar_otp_sent' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildProgress(corporate.kyc_step),
    mobile: normalizedMobile,
    otp: otpPayload,
  };
}

async function verifyAadhaarOtp({ userId, aadhaar, otp, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertKycEditable(corporate, kycRequest);

  const meta = parseMeta(kycRequest.meta);

  if (!meta.aadhaarMobile) {
    throw new AppError('Please request Aadhaar OTP first', 400);
  }

  await verifyStoredOtp({
    userId,
    identifier: meta.aadhaarMobile,
    otp,
    purpose: OTP_PURPOSE.KYC_AADHAAR,
  });

  const aadhaarMasked = maskAadhaar(aadhaar);
  const nextStep = Math.max(corporate.kyc_step, KYC_STEP.AADHAAR);

  await db.transaction(async (trx) => {
    await trx('corporates')
      .where({ id: corporate.id })
      .update({
        aadhaar_masked: aadhaarMasked,
        kyc_step: nextStep,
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
      status: 'pending',
    });
  });

  await updateKycMeta(kycRequest.id, {
    aadhaarVerified: true,
    aadhaarVerifiedAt: new Date().toISOString(),
  });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'kyc',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'aadhaar_verified' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildProgress(nextStep),
    aadhaarMasked,
    isAadhaarVerified: true,
  };
}

async function verifyPan({ userId, pan, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertKycEditable(corporate, kycRequest);
  assertStepReached(corporate.kyc_step, KYC_STEP.AADHAAR, 'Please complete Aadhaar verification first');

  const normalizedPan = validatePan(pan);
  const panDetails = await stubPanLookup(normalizedPan);
  const nextStep = Math.max(corporate.kyc_step, KYC_STEP.PAN);

  await db.transaction(async (trx) => {
    await trx('corporates')
      .where({ id: corporate.id })
      .update({
        pan: normalizedPan,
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
      status: 'pending',
    });

    await trx('corporate_documents')
      .where({ corporate_id: corporate.id, type: 'pan' })
      .whereNull('deleted_at')
      .update({ deleted_at: trx.fn.now() });

    await trx('corporate_documents').insert({
      corporate_id: corporate.id,
      type: 'pan',
      document_number: normalizedPan,
      status: 'pending',
    });
  });

  await updateKycMeta(kycRequest.id, {
    panVerified: true,
    panDetails,
    panVerifiedAt: new Date().toISOString(),
  });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'kyc',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'pan_verified', pan: normalizedPan },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildProgress(nextStep),
    pan: normalizedPan,
    panDetails,
  };
}

async function listDirectors({ userId }) {
  const { corporate } = await loadCorporateContext(userId);

  const directors = await db('corporate_directors')
    .where({ corporate_id: corporate.id })
    .whereNull('deleted_at')
    .orderBy('id', 'asc');

  return { directors };
}

async function addDirector({ userId, payload, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertKycEditable(corporate, kycRequest);
  assertStepReached(corporate.kyc_step, KYC_STEP.PAN, 'Please complete PAN verification first');

  if (!payload.fullName) {
    throw new AppError('fullName is required', 400);
  }

  const [director] = await db('corporate_directors')
    .insert({
      corporate_id: corporate.id,
      full_name: String(payload.fullName).trim(),
      din: payload.din || null,
      pan: payload.pan ? validatePan(payload.pan) : null,
      email: payload.email || null,
      phone: payload.phone || null,
      designation: payload.designation || null,
      is_authorized_person: Boolean(payload.isAuthorizedPerson),
    })
    .returning('*');

  const directorCount = await db('corporate_directors')
    .where({ corporate_id: corporate.id })
    .whereNull('deleted_at')
    .count('* as count')
    .first();

  if (Number(directorCount.count) >= 1) {
    const nextStep = Math.max(corporate.kyc_step, KYC_STEP.DIRECTORS);
    await db('corporates')
      .where({ id: corporate.id })
      .update({ kyc_step: nextStep, updated_at: db.fn.now() });
  }

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'kyc',
    action: 'create',
    status: 'success',
    referenceId: director.id,
    referenceType: 'corporate_director',
    meta: { stage: 'director_added' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    director,
    ...buildProgress(Math.max(corporate.kyc_step, KYC_STEP.DIRECTORS)),
  };
}

async function updateDirector({ userId, directorId, payload, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertKycEditable(corporate, kycRequest);

  const director = await db('corporate_directors')
    .where({ id: directorId, corporate_id: corporate.id })
    .whereNull('deleted_at')
    .first();

  if (!director) {
    throw new AppError('Director not found', 404);
  }

  const [updated] = await db('corporate_directors')
    .where({ id: director.id })
    .update({
      full_name: payload.fullName ? String(payload.fullName).trim() : director.full_name,
      din: payload.din ?? director.din,
      pan: payload.pan ? validatePan(payload.pan) : director.pan,
      email: payload.email ?? director.email,
      phone: payload.phone ?? director.phone,
      designation: payload.designation ?? director.designation,
      is_authorized_person:
        payload.isAuthorizedPerson !== undefined
          ? Boolean(payload.isAuthorizedPerson)
          : director.is_authorized_person,
      updated_at: db.fn.now(),
    })
    .returning('*');

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'kyc',
    action: 'update',
    status: 'success',
    referenceId: director.id,
    referenceType: 'corporate_director',
    meta: { stage: 'director_updated' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return { director: updated };
}

async function deleteDirector({ userId, directorId, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertKycEditable(corporate, kycRequest);

  const director = await db('corporate_directors')
    .where({ id: directorId, corporate_id: corporate.id })
    .whereNull('deleted_at')
    .first();

  if (!director) {
    throw new AppError('Director not found', 404);
  }

  await db('corporate_directors')
    .where({ id: director.id })
    .update({ deleted_at: db.fn.now(), updated_at: db.fn.now() });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'kyc',
    action: 'delete',
    status: 'success',
    referenceId: director.id,
    referenceType: 'corporate_director',
    meta: { stage: 'director_deleted' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return { deleted: true };
}

async function uploadDocument({ userId, payload, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertKycEditable(corporate, kycRequest);
  assertStepReached(corporate.kyc_step, KYC_STEP.DIRECTORS, 'Please add director details first');

  const { documentType, documentNumber, fileUrl } = payload;

  if (!documentType || !fileUrl) {
    throw new AppError('documentType and fileUrl are required', 400);
  }

  const allowedTypes = ['incorporation', 'gst', 'pan', 'bank_proof', 'aadhaar'];
  if (!allowedTypes.includes(documentType)) {
    throw new AppError(`documentType must be one of: ${allowedTypes.join(', ')}`, 400);
  }

  const [document] = await db('kyc_documents')
    .insert({
      kyc_request_id: kycRequest.id,
      document_type: documentType,
      document_number: documentNumber || null,
      file_url: fileUrl,
      status: 'pending',
    })
    .returning('*');

  if (['incorporation', 'gst', 'pan', 'bank_proof'].includes(documentType)) {
    await db('corporate_documents').insert({
      corporate_id: corporate.id,
      type: documentType,
      document_number: documentNumber || null,
      file_url: fileUrl,
      status: 'pending',
    });
  }

  const uploadedTypes = await db('kyc_documents')
    .where({ kyc_request_id: kycRequest.id })
    .whereNull('deleted_at')
    .distinct('document_type')
    .pluck('document_type');

  const hasRequired = REQUIRED_DOCUMENT_TYPES.every((type) => uploadedTypes.includes(type));
  let nextStep = corporate.kyc_step;

  if (hasRequired) {
    nextStep = Math.max(corporate.kyc_step, KYC_STEP.DOCUMENTS);
    await db('corporates')
      .where({ id: corporate.id })
      .update({ kyc_step: nextStep, updated_at: db.fn.now() });
  }

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'kyc',
    action: 'create',
    status: 'success',
    referenceId: document.id,
    referenceType: 'kyc_document',
    meta: { stage: 'document_uploaded', documentType },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    document,
    ...buildProgress(nextStep),
    uploadedTypes,
    hasRequiredDocuments: hasRequired,
  };
}

async function saveAuthorizedPerson({ userId, payload, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertKycEditable(corporate, kycRequest);
  assertStepReached(corporate.kyc_step, KYC_STEP.DOCUMENTS, 'Please upload required company documents first');

  const { name, pan, signatureFileUrl, sebiRegistrationNumber } = payload;

  if (!name || !pan || !signatureFileUrl) {
    throw new AppError('name, pan and signatureFileUrl are required', 400);
  }

  const normalizedPan = validatePan(pan);
  const authorizedPerson = {
    name: String(name).trim(),
    pan: normalizedPan,
    signatureFileUrl,
    sebiRegistrationNumber: sebiRegistrationNumber || null,
    sebiVerified: Boolean(sebiRegistrationNumber),
    savedAt: new Date().toISOString(),
  };

  await updateKycMeta(kycRequest.id, { authorizedPerson });

  const nextStep = Math.max(corporate.kyc_step, KYC_STEP.AUTHORIZED_PERSON);
  await db('corporates')
    .where({ id: corporate.id })
    .update({ kyc_step: nextStep, updated_at: db.fn.now() });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'kyc',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'authorized_person_saved' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    authorizedPerson,
    ...buildProgress(nextStep),
  };
}

async function saveBankDetails({ userId, payload, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertKycEditable(corporate, kycRequest);
  assertStepReached(
    corporate.kyc_step,
    KYC_STEP.AUTHORIZED_PERSON,
    'Please complete authorized person verification first'
  );

  const { accountNumber, ifsc, bankName, accountHolderName, fileUrl } = payload;

  if (!accountNumber || !ifsc || !bankName || !accountHolderName) {
    throw new AppError('accountNumber, ifsc, bankName and accountHolderName are required', 400);
  }

  const bank = {
    accountNumber: String(accountNumber).trim(),
    ifsc: String(ifsc).trim().toUpperCase(),
    bankName: String(bankName).trim(),
    accountHolderName: String(accountHolderName).trim(),
    fileUrl: fileUrl || null,
    savedAt: new Date().toISOString(),
  };

  await updateKycMeta(kycRequest.id, { bank });

  if (fileUrl) {
    await db('kyc_documents').insert({
      kyc_request_id: kycRequest.id,
      document_type: 'bank_proof',
      document_number: bank.ifsc,
      file_url: fileUrl,
      status: 'pending',
    });
  }

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'kyc',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'bank_saved' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return { bank };
}

async function saveDematDetails({ userId, payload, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertKycEditable(corporate, kycRequest);
  assertStepReached(
    corporate.kyc_step,
    KYC_STEP.AUTHORIZED_PERSON,
    'Please complete authorized person verification first'
  );

  const meta = parseMeta(kycRequest.meta);

  if (!meta.bank) {
    throw new AppError('Please save bank details before demat details', 400);
  }

  const { dematAccountNumber, dpId, clientId, fileUrl } = payload;

  if (!dematAccountNumber || !dpId) {
    throw new AppError('dematAccountNumber and dpId are required', 400);
  }

  const demat = {
    dematAccountNumber: String(dematAccountNumber).trim(),
    dpId: String(dpId).trim().toUpperCase(),
    clientId: clientId ? String(clientId).trim() : null,
    fileUrl: fileUrl || null,
    savedAt: new Date().toISOString(),
  };

  await updateKycMeta(kycRequest.id, { demat });

  const nextStep = Math.max(corporate.kyc_step, KYC_STEP.BANK_DEMAT);
  await db('corporates')
    .where({ id: corporate.id })
    .update({ kyc_step: nextStep, updated_at: db.fn.now() });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'kyc',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'demat_saved' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    demat,
    ...buildProgress(nextStep),
  };
}

async function submitKyc({ userId, context }) {
  const { corporate, kycRequest } = await loadCorporateContext(userId);
  assertKycEditable(corporate, kycRequest);
  assertStepReached(corporate.kyc_step, KYC_STEP.BANK_DEMAT, 'Please complete all KYC steps first');

  const meta = parseMeta(kycRequest.meta);

  if (!meta.bank || !meta.demat || !meta.authorizedPerson) {
    throw new AppError('Bank, demat and authorized person details are required', 400);
  }

  const directorCount = await db('corporate_directors')
    .where({ corporate_id: corporate.id })
    .whereNull('deleted_at')
    .count('* as count')
    .first();

  if (Number(directorCount.count) < 1) {
    throw new AppError('At least one director is required', 400);
  }

  const uploadedTypes = await db('kyc_documents')
    .where({ kyc_request_id: kycRequest.id })
    .whereNull('deleted_at')
    .distinct('document_type')
    .pluck('document_type');

  const missingDocs = REQUIRED_DOCUMENT_TYPES.filter((type) => !uploadedTypes.includes(type));

  if (missingDocs.length > 0) {
    throw new AppError(`Missing required documents: ${missingDocs.join(', ')}`, 400);
  }

  await db.transaction(async (trx) => {
    await trx('kyc_requests')
      .where({ id: kycRequest.id })
      .update({
        status: 'submitted',
        updated_at: trx.fn.now(),
      });

    await trx('corporates')
      .where({ id: corporate.id })
      .update({
        kyc_step: KYC_STEP.SUBMITTED,
        kyc_status: 'pending',
        updated_at: trx.fn.now(),
      });
  });

  await createAuditLog({
    userId,
    userRole: 'corporate',
    module: 'kyc',
    action: 'update',
    status: 'success',
    referenceId: kycRequest.id,
    referenceType: 'kyc_request',
    meta: { stage: 'kyc_submitted' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return {
    ...buildProgress(KYC_STEP.SUBMITTED),
    kycStatus: 'pending',
    requestStatus: 'submitted',
    message: 'KYC submitted successfully and is pending review',
  };
}

module.exports = {
  getStatus,
  sendAadhaarOtp,
  verifyAadhaarOtp,
  verifyPan,
  listDirectors,
  addDirector,
  updateDirector,
  deleteDirector,
  uploadDocument,
  saveAuthorizedPerson,
  saveBankDetails,
  saveDematDetails,
  submitKyc,
};
