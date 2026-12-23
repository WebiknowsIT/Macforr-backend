const AppError = require('../errors/AppError');

const APP_NAME = process.env.APP_NAME || 'Macforr';
const FAST2SMS_URL = process.env.FAST2SMS_URL || 'https://www.fast2sms.com/dev/bulkV2';
const OTP_EXPIRY_MINUTES = Number(process.env.OTP_EXPIRES_MINUTES || 10);

function isFast2SmsConfigured() {
  return Boolean(
    process.env.FAST2SMS_API_KEY &&
      process.env.FAST2SMS_SENDER_ID &&
      process.env.FAST2SMS_OTP_MESSAGE_ID
  );
}

function isSmsEnabled() {
  if (process.env.FAST2SMS_ENABLED === 'false') {
    return false;
  }
  return isFast2SmsConfigured();
}

/**
 * Fast2SMS DLT expects Indian mobiles as digits only.
 * Accepts +91XXXXXXXXXX / 91XXXXXXXXXX / XXXXXXXXXX.
 */
function normalizeIndianMobile(phone) {
  let digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) {
    digits = digits.slice(2);
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    digits = digits.slice(1);
  }
  if (!/^[6-9]\d{9}$/.test(digits)) {
    throw new AppError('A valid 10-digit Indian mobile number is required for SMS OTP', 400);
  }
  return digits;
}

/**
 * Build Fast2SMS variables_values for the DLT template.
 * Template example:
 *   Your DEVKR login OTP is {#var#}. It is valid for 10 minutes. Do not share it with anyone.
 * → FAST2SMS_OTP_VARIABLES=otp  → "482913"
 *
 * If brand is also a DLT variable:
 * → FAST2SMS_OTP_VARIABLES=brand|otp  → "DEVKR|482913"
 */
function buildOtpVariables(otp) {
  const format = String(process.env.FAST2SMS_OTP_VARIABLES || 'otp')
    .trim()
    .toLowerCase();
  const brand = String(process.env.FAST2SMS_BRAND_NAME || APP_NAME).trim();
  const parts = format.split('|').map((p) => p.trim()).filter(Boolean);

  return parts
    .map((part) => {
      if (part === 'otp') return String(otp);
      if (part === 'brand') return brand;
      if (part === 'minutes') return String(OTP_EXPIRY_MINUTES);
      return part;
    })
    .join('|');
}

async function sendFast2SmsDlt({ numbers, variablesValues, messageId, senderId }) {
  const response = await fetch(FAST2SMS_URL, {
    method: 'POST',
    headers: {
      authorization: process.env.FAST2SMS_API_KEY,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      route: 'dlt',
      sender_id: senderId || process.env.FAST2SMS_SENDER_ID,
      message: String(messageId || process.env.FAST2SMS_OTP_MESSAGE_ID),
      variables_values: variablesValues,
      numbers: Array.isArray(numbers) ? numbers.join(',') : String(numbers),
    }),
  });

  let payload = null;
  const raw = await response.text();
  try {
    payload = raw ? JSON.parse(raw) : null;
  } catch {
    payload = { raw };
  }

  // Fast2SMS returns HTTP 200 with return: false on many business failures.
  const ok =
    response.ok &&
    payload &&
    (payload.return === true || payload.return === 'true' || payload.status_code === 200);

  if (!ok) {
    const detail =
      payload?.message ||
      payload?.error ||
      (typeof payload?.raw === 'string' ? payload.raw.slice(0, 200) : null) ||
      `HTTP ${response.status}`;
    throw new AppError(`SMS delivery failed: ${detail}`, 502, payload);
  }

  return {
    requestId: payload.request_id || payload.message_id || null,
    provider: 'fast2sms',
    numbers: Array.isArray(numbers) ? numbers : [numbers],
  };
}

/**
 * Send DLT OTP SMS via Fast2SMS.
 * When SMS is not configured: skip + log in non-production; fail in production.
 */
/** Mock-company mobiles (90000xxxxx) are not real subscribers; never SMS them outside production. */
function isMockTestNumber(number) {
  return process.env.NODE_ENV !== 'production' && /^90000\d{5}$/.test(number);
}

async function sendOtpSms({ to, otp, purpose = 'verification' }) {
  const number = normalizeIndianMobile(to);

  if (isMockTestNumber(number)) {
    console.warn(`[sms] Mock test number ${number} — SMS not sent (${purpose}): ${otp}`);
    return { preview: true, to: number, provider: null };
  }

  if (!isSmsEnabled()) {
    if (process.env.NODE_ENV === 'production') {
      throw new AppError(
        'SMS service is not configured (set FAST2SMS_API_KEY, FAST2SMS_SENDER_ID, FAST2SMS_OTP_MESSAGE_ID)',
        503
      );
    }

    console.warn(
      `[sms] Fast2SMS not configured — skipped OTP to ****${number.slice(-4)} (${purpose}): ${otp}`
    );
    return { preview: true, to: number, provider: null };
  }

  try {
    const result = await sendFast2SmsDlt({
      numbers: number,
      variablesValues: buildOtpVariables(otp),
    });

    console.info(`[sms] OTP sent to ****${number.slice(-4)} (${purpose}) requestId=${result.requestId || 'n/a'}`);
    return { preview: false, to: number, ...result };
  } catch (error) {
    console.error(`[sms] Failed OTP to ****${number.slice(-4)} (${purpose}): ${error.message}`);
    throw error;
  }
}

module.exports = {
  sendOtpSms,
  normalizeIndianMobile,
  isSmsEnabled,
  isFast2SmsConfigured,
};
