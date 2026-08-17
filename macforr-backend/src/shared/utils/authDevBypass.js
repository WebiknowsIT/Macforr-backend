/**
 * Development-only auth bypass for OTP / MPIN.
 * Enabled only when AUTH_DEV_BYPASS=true AND NODE_ENV !== 'production'.
 * Turn off AUTH_DEV_BYPASS when shipping real verification.
 */

function isAuthDevBypassEnabled() {
  return (
    String(process.env.AUTH_DEV_BYPASS || '').toLowerCase() === 'true' &&
    process.env.NODE_ENV !== 'production'
  );
}

function getDevOtp() {
  return String(process.env.AUTH_DEV_OTP || '123456').trim();
}

function getDevMpin() {
  return String(process.env.AUTH_DEV_MPIN || '1234').trim();
}

function matchesDevOtp(otp) {
  return isAuthDevBypassEnabled() && String(otp || '').trim() === getDevOtp();
}

function matchesDevMpin(mpin) {
  return isAuthDevBypassEnabled() && String(mpin || '').trim() === getDevMpin();
}

/** Random 6-digit OTP, or fixed AUTH_DEV_OTP when bypass is on. */
function resolveOtpToIssue() {
  if (isAuthDevBypassEnabled()) {
    return getDevOtp();
  }

  return String(Math.floor(100000 + Math.random() * 900000));
}

function logAuthDevBypassWarning() {
  if (!isAuthDevBypassEnabled()) {
    return;
  }

  console.warn(
    `[AUTH_DEV_BYPASS] ON — OTP=${getDevOtp()} MPIN=${getDevMpin()} (disabled when NODE_ENV=production)`
  );
}

module.exports = {
  isAuthDevBypassEnabled,
  getDevOtp,
  getDevMpin,
  matchesDevOtp,
  matchesDevMpin,
  resolveOtpToIssue,
  logAuthDevBypassWarning,
};
