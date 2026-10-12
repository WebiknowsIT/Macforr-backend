const db = require('../../config/db');
const AppError = require('../errors/AppError');
const razorpay = require('../integrations/razorpay/razorpay.client');

function toPaise(rupees) {
  const paise = Math.round(Number(rupees) * 100);
  if (!Number.isFinite(paise) || paise < 100) {
    throw new AppError('Payment amount must be at least ₹1', 400);
  }
  return paise;
}

function parseMeta(value) {
  if (!value) return {};
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return {};
  }
}

function firstInsertedRow(inserted) {
  if (!inserted) return null;
  if (Array.isArray(inserted)) return inserted[0] || null;
  return inserted;
}

function mapCheckout(row) {
  if (!row?.razorpay_order_id) {
    throw new AppError('Payment order details missing', 502);
  }

  const key = razorpay.keyId();
  if (!key) {
    throw new AppError('Razorpay key is not configured', 503);
  }

  const orderId = row.razorpay_order_id;
  const amountPaise = Number(row.amount_paise);
  const currency = row.currency || 'INR';

  return {
    paymentId: String(row.id),
    purpose: row.purpose,
    referenceId: row.reference_id,
    status: row.status,
    amount: amountPaise / 100,
    amountPaise,
    currency,
    key,
    keyId: key,
    orderId,
    order_id: orderId,
    razorpayOrderId: orderId,
    razorpayKeyId: key,
    razorpay_order_id: orderId,
    razorpay_key_id: key,
    razorpay: {
      key,
      keyId: key,
      orderId,
      order_id: orderId,
      amount: amountPaise,
      currency,
      mock: razorpay.isMockEnabled(),
    },
  };
}

async function createPaymentCheckout({
  userId,
  purpose,
  referenceId,
  amountRupees,
  receipt,
  notes,
  meta,
}) {
  const amountPaise = toPaise(amountRupees);
  const reference = String(referenceId);

  await db('razorpay_payments')
    .where({ purpose, reference_id: reference, status: 'created' })
    .update({ status: 'cancelled', updated_at: db.fn.now() });

  const order = await razorpay.createOrder({
    amount: amountPaise,
    currency: 'INR',
    receipt,
    notes: notes || { purpose, referenceId: reference },
  });

  const inserted = await db('razorpay_payments')
    .insert({
      user_id: userId,
      purpose,
      reference_id: reference,
      amount_paise: amountPaise,
      currency: 'INR',
      status: 'created',
      razorpay_order_id: order.id,
      meta: meta || null,
    })
    .returning('*');

  return mapCheckout(firstInsertedRow(inserted));
}

async function fulfillPayment(paymentRow) {
  const payment = { ...paymentRow, meta: parseMeta(paymentRow.meta) };
  if (payment.purpose === 'reel_campaign') {
    const networking = require('../../modules/corporate/services/networking.service');
    await networking.fulfillReelPayment(payment);
    return;
  }
  if (payment.purpose === 'gold_buy') {
    const gold = require('../../modules/investor/services/gold.service');
    await gold.fulfillGoldPayment(payment);
    return;
  }
  throw new AppError('Unknown payment purpose', 500);
}

async function markPaidAndFulfill({ orderId, paymentId, signature, amountPaise }) {
  const claimed = await db.transaction(async (trx) => {
    const row = await trx('razorpay_payments').where({ razorpay_order_id: orderId }).forUpdate().first();
    if (!row) {
      throw new AppError('Payment order not found', 404);
    }
    if (Number(amountPaise) !== Number(row.amount_paise)) {
      throw new AppError('Payment amount does not match the order', 400);
    }
    if (row.status === 'paid') {
      return { alreadyFulfilled: true, row };
    }
    if (row.status === 'refunded') {
      throw new AppError('This payment was refunded', 409);
    }
    if (row.status === 'processing') {
      throw new AppError('Payment is already being processed', 409);
    }
    if (row.status !== 'created') {
      throw new AppError('Payment cannot be completed', 400);
    }

    await trx('razorpay_payments').where({ id: row.id }).update({
      status: 'processing',
      razorpay_payment_id: paymentId,
      razorpay_signature: signature || null,
      updated_at: trx.fn.now(),
    });

    return {
      alreadyFulfilled: false,
      row: { ...row, razorpay_payment_id: paymentId, razorpay_signature: signature || null },
    };
  });

  if (claimed.alreadyFulfilled) {
    return claimed;
  }

  try {
    await fulfillPayment(claimed.row);
  } catch (error) {
    if (claimed.row.purpose === 'gold_buy' && paymentId) {
      try {
        await razorpay.refundPayment({
          paymentId,
          amount: Number(claimed.row.amount_paise),
        });
        await db('razorpay_payments').where({ id: claimed.row.id }).update({
          status: 'refunded',
          updated_at: db.fn.now(),
        });
      } catch {
        await db('razorpay_payments').where({ id: claimed.row.id }).update({
          status: 'created',
          updated_at: db.fn.now(),
        });
      }
    } else {
      await db('razorpay_payments').where({ id: claimed.row.id }).update({
        status: 'created',
        updated_at: db.fn.now(),
      });
    }
    throw error;
  }

  await db('razorpay_payments').where({ id: claimed.row.id }).update({
    status: 'paid',
    paid_at: db.fn.now(),
    updated_at: db.fn.now(),
  });

  const paid = await db('razorpay_payments').where({ id: claimed.row.id }).first();
  return { alreadyFulfilled: false, row: paid };
}

async function verifyCheckout({ userId, orderId, paymentId, signature }) {
  if (!orderId || !paymentId || !signature) {
    throw new AppError('razorpayOrderId, razorpayPaymentId, and razorpaySignature are required', 400);
  }

  const row = await db('razorpay_payments')
    .where({ razorpay_order_id: orderId, user_id: userId })
    .first();
  if (!row) {
    throw new AppError('Payment order not found', 404);
  }

  if (!razorpay.verifyCheckoutSignature({ orderId, paymentId, signature })) {
    throw new AppError('Invalid payment signature', 400);
  }

  let amountPaise = Number(row.amount_paise);
  if (!razorpay.isMockEnabled()) {
    const remote = await razorpay.fetchPayment(paymentId);
    if (remote.status !== 'captured') {
      throw new AppError('Payment is not captured yet', 400);
    }
    if (String(remote.order_id) !== String(orderId)) {
      throw new AppError('Payment does not belong to this order', 400);
    }
    amountPaise = Number(remote.amount);
  }

  return markPaidAndFulfill({ orderId, paymentId, signature, amountPaise });
}

async function handleWebhook({ rawBody, signature }) {
  if (!rawBody) {
    throw new AppError('Webhook body is required', 400);
  }
  if (!razorpay.verifyWebhookSignature({ rawBody, signature })) {
    throw new AppError('Invalid webhook signature', 400);
  }

  const event = JSON.parse(Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody));
  const entity = event?.payload?.payment?.entity;
  if (!entity?.order_id) {
    return { ignored: true };
  }

  if (event.event === 'payment.failed') {
    await db('razorpay_payments')
      .where({ razorpay_order_id: entity.order_id, status: 'created' })
      .update({
        status: 'failed',
        razorpay_payment_id: entity.id || null,
        updated_at: db.fn.now(),
      });
    return { failed: true };
  }

  if (event.event !== 'payment.captured') {
    return { ignored: true };
  }

  return markPaidAndFulfill({
    orderId: entity.order_id,
    paymentId: entity.id,
    signature: null,
    amountPaise: Number(entity.amount),
  });
}

module.exports = {
  createPaymentCheckout,
  verifyCheckout,
  handleWebhook,
  mapCheckout,
};
