const crypto = require('crypto');
const fs = require('fs');
const XLSX = require('xlsx');
const { AppError, bcrypt, createAuditLog, db } = require('./shared');
const { buildUniqueReferralCode } = require('../../../shared/services/referral.service');
const emailService = require('../../../shared/services/email.service');
const surepassService = require('../../../shared/services/surepass.service');
const onboardingService = require('../../corporate/services/onboarding.service');
const { SIGNUP_STEP } = require('../../corporate/constants/signupSteps');

const MAX_ROWS = 1000;
const HEADER_PATTERN = /^(gst|gstin|gst number|gst no|cin|id number|id_number|registration|registration number)$/i;
const APP_NAME = process.env.APP_NAME || 'Macforr';
const runningBatches = new Set();

function cleanCell(value) {
  return String(value ?? '').trim().toUpperCase().replace(/\s+/g, '');
}

function parseImportFile(file) {
  if (!file?.path) {
    throw new AppError('Upload an Excel (.xlsx) or CSV file in the "file" field', 400);
  }

  let rows;
  try {
    const workbook = XLSX.readFile(file.path);
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    rows = sheet ? XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', blankrows: false }) : [];
  } catch (error) {
    throw new AppError('Unable to read the file. Upload a valid Excel (.xlsx) or CSV file.', 400);
  } finally {
    fs.promises.unlink(file.path).catch(() => {});
  }

  if (!rows.length) {
    throw new AppError('The file is empty', 400);
  }

  let columnIndex = 0;
  let startIndex = 0;
  const header = rows[0].map((cell) => String(cell ?? '').trim());
  const headerIndex = header.findIndex((cell) => HEADER_PATTERN.test(cell));
  if (headerIndex !== -1) {
    columnIndex = headerIndex;
    startIndex = 1;
  } else if (!onboardingService.classifyRegistrationNumber(cleanCell(rows[0][0]))) {
    startIndex = 1;
  }

  const values = rows
    .slice(startIndex)
    .map((row, index) => ({ rowNumber: startIndex + index + 1, idNumber: cleanCell(row[columnIndex]) }))
    .filter((row) => row.idNumber);

  if (!values.length) {
    throw new AppError('No GST numbers found. Put one GST number per row in the first column.', 400);
  }
  if (values.length > MAX_ROWS) {
    throw new AppError(`A file can have up to ${MAX_ROWS} GST numbers`, 400);
  }
  return values;
}

function buildTemplate() {
  const sheet = XLSX.utils.aoa_to_sheet([['GST'], ['27AABCT1234Q1Z5']]);
  sheet['!cols'] = [{ wch: 22 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, 'Companies');
  return XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
}

function normalizeEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

function normalizeMobile(value) {
  let digits = String(value || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1);
  return /^[6-9]\d{9}$/.test(digits) ? digits : null;
}

function formatBatch(row) {
  return {
    id: String(row.id),
    fileName: row.file_name,
    status: row.status,
    totalRows: row.total_rows,
    processedRows: row.processed_rows,
    createdCount: row.created_count,
    skippedCount: row.skipped_count,
    failedCount: row.failed_count,
    error: row.error || null,
    createdAt: row.created_at,
    completedAt: row.completed_at,
  };
}

function formatRow(row) {
  return {
    id: String(row.id),
    rowNumber: row.row_number,
    idNumber: row.id_number,
    status: row.status,
    message: row.message,
    companyName: row.company_name,
    email: row.email,
    emailSent: Boolean(row.email_sent),
    corporateId: row.corporate_id ? String(row.corporate_id) : null,
    updatedAt: row.updated_at,
  };
}

async function sendWelcomeEmail({ to, companyName }) {
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #111;">
      <h2 style="margin-bottom: 8px;">Welcome to ${APP_NAME}</h2>
      <p>An account has been created for <strong>${companyName}</strong>.</p>
      <p style="margin: 16px 0 4px;">Open the ${APP_NAME} Corporate app and activate with:</p>
      <p style="margin: 0;">Email: <strong>${to}</strong></p>
      <p style="margin: 12px 0 0;">We will send you a one-time code by email or SMS to your registered mobile. After you enter it, set your own 4-digit M-PIN to finish login. No default M-PIN is assigned.</p>
      <p style="margin: 16px 0 0; color: #888; font-size: 12px;">If you did not expect this email, you can ignore it.</p>
    </div>
  `.trim();

  await emailService.sendEmail({ to, subject: `${APP_NAME} — Activate your corporate account`, html });
}

async function updateRow(rowId, patch) {
  await db('corporate_import_rows')
    .where({ id: rowId })
    .update({ ...patch, updated_at: db.fn.now() });
}

async function isDuplicate({ gst, cin }) {
  if (gst) {
    const byGst = await db('corporates').whereNull('deleted_at').whereRaw('UPPER(gstin) = ?', [gst]).first('id');
    if (byGst) return 'A company with this GST is already registered';
  }
  if (cin) {
    const byCin = await db('corporates').whereNull('deleted_at').whereRaw('UPPER(cin) = ?', [cin]).first('id');
    if (byCin) return 'A company with this CIN is already registered';
  }
  return null;
}

async function createCorporateAccount({ companyName, email, phone, batchId }) {
  const passwordHash = await bcrypt.hash(`sys_${crypto.randomUUID()}`, 10);

  return db.transaction(async (trx) => {
    const referralCode = await buildUniqueReferralCode(trx, companyName);
    const [user] = await trx('users')
      .insert({
        name: companyName,
        email: email || `import_${Date.now()}_${crypto.randomInt(1e6)}@import.macforr.local`,
        phone: phone || null,
        phone_isd_code: phone ? '+91' : null,
        password: passwordHash,
        role: 'corporate',
        status: 'active',
        mpin_hash: null,
        mpin_set_at: null,
        mpin_change_required: false,
        referral_code: referralCode,
      })
      .returning(['id']);

    const [corporate] = await trx('corporates')
      .insert({
        user_id: user.id,
        company_name: companyName,
        status: 'active',
        signup_step: SIGNUP_STEP.COMPLETED,
        step_completed: 1,
        is_email_verified: false,
        is_phone_verified: false,
        contact_phone: phone || null,
        contact_phone_isd: phone ? '+91' : null,
      })
      .returning(['id']);

    await trx('kyc_requests').insert({
      user_id: user.id,
      user_type: 'corporate',
      kyc_type: 'full',
      status: 'draft',
      meta: JSON.stringify({ importedByAdmin: true, importBatchId: Number(batchId) }),
    });

    return { userId: Number(user.id), corporateId: Number(corporate.id) };
  });
}

async function processRow(batchId, row) {
  const registration = onboardingService.classifyRegistrationNumber(row.id_number);
  if (!registration) {
    return { status: 'failed', message: 'Not a valid GST or CIN number' };
  }

  const gst = registration.kind === 'gst' ? registration.value : null;
  let cin = registration.kind === 'cin' ? registration.value : null;

  const duplicateBefore = await isDuplicate({ gst, cin });
  if (duplicateBefore) {
    return { status: 'skipped', message: duplicateBefore };
  }

  let lookup;
  try {
    lookup = await surepassService.companyDetails(registration.value);
  } catch (error) {
    return { status: 'failed', message: `Company lookup failed: ${error.message}` };
  }

  const companyName = lookup?.companyName ? String(lookup.companyName).trim() : null;
  if (!companyName) {
    return { status: 'failed', message: 'Company name not found for this number' };
  }

  const linkedCin = onboardingService.classifyRegistrationNumber(lookup.companyInfo?.cin || lookup.companyId);
  if (!cin && linkedCin?.kind === 'cin') {
    cin = linkedCin.value;
  }

  const duplicateAfter = await isDuplicate({ gst: null, cin: gst ? cin : null });
  if (duplicateAfter) {
    return { status: 'skipped', message: duplicateAfter, companyName };
  }

  const email = normalizeEmail(lookup.companyInfo?.emailId);
  if (email) {
    const existingUser = await db('users').whereNull('deleted_at').whereRaw('LOWER(email) = ?', [email]).first('id');
    if (existingUser) {
      return { status: 'skipped', message: 'This email is already registered', companyName, email };
    }
  }

  let phone = normalizeMobile(lookup.companyInfo?.mobileNumber);
  let phoneNote = '';
  if (phone) {
    const phoneTaken = await db('users').whereNull('deleted_at').where({ phone }).first('id');
    if (phoneTaken) {
      phone = null;
      phoneNote = ' Mobile number skipped (already used by another account).';
    }
  }

  const { userId, corporateId } = await createCorporateAccount({ companyName, email, phone, batchId });

  const { corporate, kycRequest } = await onboardingService.loadCorporateContext(userId);
  if (cin) {
    await onboardingService.persistCinCompanyDetails({
      corporate,
      kycRequestId: kycRequest.id,
      cin,
      details: { ...lookup, companyName },
      extraMeta: { registrationPath: gst ? 'gst' : 'cin' },
    });
  }
  if (gst) {
    await onboardingService.persistGstCompany({
      corporate,
      kycRequestId: kycRequest.id,
      gst,
      companyName,
      gstDetails: { companyName, address: lookup.companyInfo?.registeredAddress || null, source: lookup.source },
      extraMeta: { registrationPath: 'gst', companyNameSource: 'lookup' },
    });
  }

  let emailSent = false;
  let emailNote = '';
  if (email) {
    try {
      await sendWelcomeEmail({ to: email, companyName });
      emailSent = true;
    } catch (error) {
      emailNote = ` Welcome email failed: ${error.message}`;
    }
  }

  const mobileNote = phone ? ` Activation OTP can also go to mobile ${phone}.` : phoneNote;

  return {
    status: email ? 'created' : 'created_no_email',
    message: email
      ? `Account created with no default M-PIN.${emailSent ? ' Activation instructions emailed.' : emailNote}${mobileNote}`
      : phone
        ? `Account created with no default M-PIN. No email in the company record; activate with the mobile OTP (${phone}).`
        : `Account created with no default M-PIN. No email or mobile in the company record, so it cannot be activated yet. Add one from the corporate edit page.${phoneNote}`,
    companyName,
    email,
    emailSent,
    corporateId,
    userId,
  };
}

async function refreshBatchCounts(batchId) {
  const counts = await db('corporate_import_rows')
    .where({ batch_id: batchId })
    .select(
      db.raw("COUNT(*) FILTER (WHERE status <> 'pending') as processed"),
      db.raw("COUNT(*) FILTER (WHERE status IN ('created', 'created_no_email')) as created"),
      db.raw("COUNT(*) FILTER (WHERE status = 'skipped') as skipped"),
      db.raw("COUNT(*) FILTER (WHERE status = 'failed') as failed")
    )
    .first();

  await db('corporate_import_batches')
    .where({ id: batchId })
    .update({
      processed_rows: Number(counts.processed || 0),
      created_count: Number(counts.created || 0),
      skipped_count: Number(counts.skipped || 0),
      failed_count: Number(counts.failed || 0),
      updated_at: db.fn.now(),
    });
}

async function processBatch(batchId) {
  const key = String(batchId);
  if (runningBatches.has(key)) return;
  runningBatches.add(key);

  try {
    await db('corporate_import_batches')
      .where({ id: batchId })
      .update({ status: 'processing', updated_at: db.fn.now() });

    const pending = await db('corporate_import_rows')
      .where({ batch_id: batchId, status: 'pending' })
      .orderBy('row_number', 'asc');

    for (const row of pending) {
      let result;
      try {
        result = await processRow(batchId, row);
      } catch (error) {
        console.error(`[corporate-import] batch ${batchId} row ${row.row_number} failed:`, error.message);
        result = { status: 'failed', message: error.message || 'Unexpected error' };
      }

      await updateRow(row.id, {
        status: result.status,
        message: result.message || null,
        company_name: result.companyName || null,
        email: result.email || null,
        email_sent: Boolean(result.emailSent),
        corporate_id: result.corporateId || null,
        user_id: result.userId || null,
      });
      await refreshBatchCounts(batchId);
    }

    await db('corporate_import_batches')
      .where({ id: batchId })
      .update({ status: 'completed', completed_at: db.fn.now(), updated_at: db.fn.now() });
  } catch (error) {
    console.error(`[corporate-import] batch ${batchId} stopped:`, error.message);
    await db('corporate_import_batches')
      .where({ id: batchId })
      .update({ status: 'failed', error: error.message, updated_at: db.fn.now() })
      .catch(() => {});
  } finally {
    runningBatches.delete(key);
  }
}

async function createImportBatch({ file, actor, context = {} }) {
  const rows = parseImportFile(file);

  const batchId = await db.transaction(async (trx) => {
    const [batch] = await trx('corporate_import_batches')
      .insert({
        created_by: actor?.id || null,
        file_name: file.originalname || null,
        status: 'queued',
        total_rows: rows.length,
      })
      .returning(['id']);

    await trx('corporate_import_rows').insert(
      rows.map((row) => ({
        batch_id: batch.id,
        row_number: row.rowNumber,
        id_number: row.idNumber.slice(0, 40),
        status: 'pending',
      }))
    );
    return batch.id;
  });

  await createAuditLog({
    userId: actor?.id || null,
    userRole: actor?.role || 'admin',
    module: 'admin',
    action: 'create',
    status: 'success',
    referenceId: batchId,
    referenceType: 'corporate_import_batch',
    meta: { stage: 'corporate_bulk_import_started', totalRows: rows.length },
    ipAddress: context.ipAddress || null,
    userAgent: context.userAgent || null,
  });

  setImmediate(() => {
    processBatch(batchId).catch((error) => console.error('[corporate-import]', error.message));
  });

  return getImportBatch({ batchId });
}

async function getImportBatch({ batchId }) {
  const id = Number(batchId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new AppError('Valid import id is required', 400);
  }

  const batch = await db('corporate_import_batches').where({ id }).first();
  if (!batch) {
    throw new AppError('Import not found', 404);
  }

  const rows = await db('corporate_import_rows').where({ batch_id: id }).orderBy('row_number', 'asc');
  return { ...formatBatch(batch), rows: rows.map(formatRow) };
}

async function listImportBatches({ query = {} }) {
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 100);
  const rows = await db('corporate_import_batches').orderBy('id', 'desc').limit(limit);
  return { items: rows.map(formatBatch) };
}

/** Continues imports that were still running when the server stopped. */
async function resumeInterruptedImports() {
  if (!(await db.schema.hasTable('corporate_import_batches'))) return;
  const batches = await db('corporate_import_batches').whereIn('status', ['queued', 'processing']).select('id');
  for (const batch of batches) {
    processBatch(batch.id).catch((error) => console.error('[corporate-import]', error.message));
  }
}

module.exports = {
  buildTemplate,
  createImportBatch,
  getImportBatch,
  listImportBatches,
  resumeInterruptedImports,
};
