const nodemailer = require('nodemailer');
const AppError = require('../errors/AppError');

const APP_NAME = process.env.APP_NAME || 'Macforr';
const OTP_EXPIRY_MINUTES = Number(process.env.OTP_EXPIRES_MINUTES || 10);

let transporter = null;

function isSmtpConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_PORT && process.env.EMAIL_FROM);
}

function getTransporter() {
  if (transporter) {
    return transporter;
  }

  if (!isSmtpConfigured()) {
    return null;
  }

  const auth =
    process.env.SMTP_USER && process.env.SMTP_PASS
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined;

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === 'true',
    auth,
  });

  return transporter;
}

function stripHtml(html) {
  return String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

function resolveOtpPurposeLabel(purpose) {
  const labels = {
    login: 'sign in',
    signup_email: 'email verification',
    signup_phone: 'phone verification',
    forgot_mpin: 'M-PIN reset',
    new_device_login: 'sign in on a new device',
    activate_account: 'account activation',
    change_login_email: 'login email change',
    change_login_phone: 'login mobile number change',
    change_business_email: 'business email change',
    change_business_phone: 'business mobile number change',
  };

  return labels[purpose] || 'verification';
}

async function sendEmail({ to, subject, html, text }) {
  const normalizedTo = String(to || '').trim().toLowerCase();

  if (!normalizedTo.includes('@')) {
    throw new AppError('Valid recipient email is required', 400);
  }

  if (!subject) {
    throw new AppError('Email subject is required', 400);
  }

  const mailOptions = {
    from: process.env.EMAIL_FROM,
    to: normalizedTo,
    subject,
    html,
    text: text || stripHtml(html),
  };

  const transport = getTransporter();

  if (!transport) {
    if (process.env.NODE_ENV === 'production') {
      throw new AppError('Email service is not configured', 503);
    }

    console.warn(`[email] SMTP not configured — skipped send to ${normalizedTo}: ${subject}`);
    return { messageId: null, preview: true, to: normalizedTo };
  }

  const info = await transport.sendMail(mailOptions);

  return {
    messageId: info.messageId,
    preview: false,
    to: normalizedTo,
  };
}

async function sendOtpEmail({
  to,
  otp,
  purpose = 'verification',
  expiresInMinutes = OTP_EXPIRY_MINUTES,
}) {
  const purposeLabel = resolveOtpPurposeLabel(purpose);
  const subject = `${APP_NAME} — Your verification code`;
  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #111;">
      <h2 style="margin-bottom: 8px;">${APP_NAME}</h2>
      <p style="margin: 0 0 16px;">Use the code below to complete your ${purposeLabel}.</p>
      <p style="font-size: 28px; font-weight: bold; letter-spacing: 6px; margin: 24px 0;">${otp}</p>
      <p style="margin: 0; color: #555;">This code expires in ${expiresInMinutes} minutes.</p>
      <p style="margin: 16px 0 0; color: #888; font-size: 12px;">If you did not request this, you can ignore this email.</p>
    </div>
  `.trim();

  const result = await sendEmail({ to, subject, html });

  if (result.preview && process.env.NODE_ENV !== 'production') {
    console.info(`[email] OTP for ${result.to} (${purposeLabel}): ${otp}`);
  }

  return result;
}

module.exports = {
  sendEmail,
  sendOtpEmail,
  isSmtpConfigured,
};
