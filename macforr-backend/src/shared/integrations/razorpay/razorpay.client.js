const crypto = require('crypto');
const AppError = require('../../errors/AppError');

const API_BASE = 'https://api.razorpay.com/v1';

function isMockEnabled() {
  if (process.env.NODE_ENV === 'production') {
    return false;
  }
  const value = String(process.env.RAZORPAY_MOCK || '').trim().toLowerCase();
  return ['1', 'true', 'yes', 'on'].includes(value);
}

function keyId() {
  return String(process.env.RAZORPAY_KEY_ID || (isMockEnabled() ? 'rzp_test_mock' : '')).trim();
}

function keySecret() {
  return String(process.env.RAZORPAY_KEY_SECRET || '').trim();
}

function webhookSecret() {
  return String(process.env.RAZORPAY_WEBHOOK_SECRET || '').trim();
}

function assertConfigured() {
  if (isMockEnabled()) return;
  if (!keyId() || !keySecret()) {
    throw new AppError('Razorpay is not configured (RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET)', 503);
  }
}

function authHeader() {
  assertConfigured();
  const token = Buffer.from(`${keyId()}:${keySecret()}`).toString('base64');
  return `Basic ${token}`;
}

async function razorpayRequest(path, { method = 'GET', body } = {}) {
  assertConfigured();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch(`${API_BASE}${path}`, {
      method,
      headers: {
        Authorization: authHeader(),
        'Content-Type': 'application/json',
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const message =
        payload?.error?.description || payload?.error?.reason || 'Razorpay request failed';
      throw new AppError(message, response.status >= 500 ? 502 : 400);
    }
    return payload;
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error.name === 'AbortError') {
      throw new AppError('Razorpay request timed out', 504);
    }
    throw new AppError('Razorpay request failed', 502);
  } finally {
    clearTimeout(timeout);
  }
}

async function createOrder({ amount, currency = 'INR', receipt, notes = {} }) {
  if (isMockEnabled()) {
    return {
      id: `order_mock_${crypto.randomBytes(8).toString('hex')}`,
      amount,
      currency,
      receipt,
      status: 'created',
    };
  }

  return razorpayRequest('/orders', {
    method: 'POST',
    body: {
      amount,
      currency,
      receipt: String(receipt || '').slice(0, 40),
      notes,
      payment_capture: 1,
    },
  });
}

async function fetchPayment(paymentId) {
  if (isMockEnabled()) {
    return { id: paymentId, status: 'captured', order_id: null, amount: null };
  }
  return razorpayRequest(`/payments/${encodeURIComponent(paymentId)}`);
}

async function refundPayment({ paymentId, amount }) {
  if (isMockEnabled()) {
    return { id: `rfnd_mock_${crypto.randomBytes(6).toString('hex')}`, payment_id: paymentId, amount };
  }
  return razorpayRequest(`/payments/${encodeURIComponent(paymentId)}/refund`, {
    method: 'POST',
    body: { amount },
  });
}

function safeEqual(left, right) {
  const a = Buffer.from(String(left || ''));
  const b = Buffer.from(String(right || ''));
  if (a.length !== b.length || a.length === 0) return false;
  return crypto.timingSafeEqual(a, b);
}

function verifyCheckoutSignature({ orderId, paymentId, signature }) {
  if (isMockEnabled()) {
    return String(signature || '') === 'mock';
  }
  assertConfigured();
  const expected = crypto
    .createHmac('sha256', keySecret())
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return safeEqual(expected, signature);
}

function verifyWebhookSignature({ rawBody, signature }) {
  if (isMockEnabled()) {
    return String(signature || '') === 'mock';
  }
  const secret = webhookSecret();
  if (!secret) {
    throw new AppError('Razorpay webhook secret is not configured', 503);
  }
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  return safeEqual(expected, signature);
}

module.exports = {
  isMockEnabled,
  keyId,
  createOrder,
  fetchPayment,
  refundPayment,
  verifyCheckoutSignature,
  verifyWebhookSignature,
};
