const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const safegold = require('../../../shared/integrations/safegold/safegold.client');

function toNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function roundDown4(value) {
  return Math.floor(Number(value) * 10000) / 10000;
}

function roundUp2(value) {
  return Math.ceil(Number(value) * 100) / 100;
}

function buildDisplayName(user, investor) {
  const parts = [investor?.first_name, investor?.middle_name, investor?.last_name]
    .map((part) => String(part || '').trim())
    .filter(Boolean);
  if (parts.length) return parts.join(' ');
  return String(user?.name || '').trim() || null;
}

async function loadInvestorContext(userId) {
  const user = await db('users')
    .where({ id: userId, role: 'investor' })
    .whereNull('deleted_at')
    .first();

  if (!user) {
    throw new AppError('Investor user not found', 404);
  }

  const investor = await db('investors')
    .where({ user_id: user.id })
    .whereNull('deleted_at')
    .first();

  if (!investor) {
    throw new AppError('Investor profile not found', 404);
  }

  return { user, investor };
}

async function getMappedSafeGoldUser(userId) {
  return db('investor_safegold_users')
    .where({ user_id: userId })
    .whereNull('deleted_at')
    .first();
}

function parseJsonMeta(meta) {
  if (!meta) return {};
  if (typeof meta === 'object') return meta;
  try {
    return JSON.parse(meta);
  } catch {
    return {};
  }
}

function buildAddressFromParts(address) {
  if (!address || typeof address !== 'object') return null;
  const parts = [
    address.house,
    address.street,
    address.landmark,
    address.loc,
    address.vtc,
    address.po,
    address.subdist,
    address.dist,
    address.state,
    address.country,
    address.zip,
  ]
    .map((part) => String(part || '').trim())
    .filter(Boolean);
  return parts.length ? parts.join(', ') : null;
}

/** DigiLocker Aadhaar zip + address stored on KYC complete. */
async function loadAadhaarDeliveryFromKyc(userId) {
  const row = await db('kyc_requests')
    .where({ user_id: userId, user_type: 'investor' })
    .whereNull('deleted_at')
    .orderBy('id', 'desc')
    .first();

  if (!row) {
    return { zip: null, fullAddress: null };
  }

  const details = parseJsonMeta(row.meta).aadhaarDetails || {};
  const zip = String(details.zip || details.address?.zip || '').trim() || null;
  const fullAddress =
    String(details.fullAddress || '').trim() ||
    buildAddressFromParts(details.address) ||
    null;

  return { zip, fullAddress };
}

async function requireMappedSafeGoldUser(userId) {
  const mapped = await getMappedSafeGoldUser(userId);
  if (!mapped) {
    throw new AppError('SafeGold wallet not registered. Call POST /gold/register first.', 404);
  }
  return mapped;
}

function extractSafeGoldUserId(payload) {
  const id =
    payload?.id ??
    payload?.user_id ??
    payload?.customer_user_id ??
    payload?.data?.id ??
    payload?.data?.user_id;

  const n = toNumber(id);
  if (!n) {
    throw new AppError('SafeGold user id missing in response', 502, payload);
  }
  return n;
}

/**
 * Register investor on SafeGold (idempotent via local mapping).
 * Body overrides: name, mobileNo, email, pinCode, deliveryAddress.
 * pinCode / deliveryAddress fall back to DigiLocker Aadhaar (KYC meta).
 */
async function register({ userId, payload = {} }) {
  const existing = await getMappedSafeGoldUser(userId);
  if (existing) {
    const wallet = await safegold.getUser(existing.safegold_user_id);
    return {
      alreadyRegistered: true,
      safegoldUserId: existing.safegold_user_id,
      wallet,
    };
  }

  const { user, investor } = await loadInvestorContext(userId);
  const aadhaarDelivery = await loadAadhaarDeliveryFromKyc(userId);

  const name =
    String(payload.name || buildDisplayName(user, investor) || '').trim() || 'Investor';
  const mobileNo = String(payload.mobileNo || payload.mobile_no || user.phone || '')
    .replace(/\D/g, '')
    .slice(-10);
  const email = String(payload.email || user.email || '').trim();
  const pinCode = String(
    payload.pinCode || payload.pin_code || payload.pincode || aadhaarDelivery.zip || ''
  ).trim();
  const deliveryAddress = String(
    payload.deliveryAddress ||
      payload.delivery_address ||
      aadhaarDelivery.fullAddress ||
      'Not provided'
  ).trim();

  if (!mobileNo || mobileNo.length !== 10) {
    throw new AppError('Valid 10-digit mobile number is required for SafeGold registration', 400);
  }
  if (!pinCode || !/^\d{6}$/.test(pinCode)) {
    throw new AppError(
      'Valid 6-digit pinCode is required. Complete DigiLocker Aadhaar KYC or send pinCode in the body.',
      400
    );
  }

  const sgPayload = {
    name,
    mobile_no: mobileNo,
    email: email || undefined,
    pin_code: pinCode,
    delivery_address: deliveryAddress,
  };

  const response = await safegold.createUser(sgPayload);
  const safegoldUserId = extractSafeGoldUserId(response);

  await db('investor_safegold_users').insert({
    user_id: userId,
    safegold_user_id: safegoldUserId,
    name,
    mobile_no: mobileNo,
    email: email || null,
    pin_code: pinCode,
    delivery_address: deliveryAddress,
    raw_response: response,
  });

  return {
    alreadyRegistered: false,
    safegoldUserId,
    wallet: response,
  };
}

async function getWallet({ userId }) {
  const mapped = await requireMappedSafeGoldUser(userId);
  const wallet = await safegold.getUser(mapped.safegold_user_id);
  return {
    safegoldUserId: mapped.safegold_user_id,
    wallet,
  };
}

async function listTransactions({ userId }) {
  const mapped = await requireMappedSafeGoldUser(userId);
  const items = await safegold.listUserTransactions(mapped.safegold_user_id);
  return {
    safegoldUserId: mapped.safegold_user_id,
    items,
  };
}

async function getBuyPrice() {
  return safegold.getBuyPrice();
}

async function getSellPrice() {
  return safegold.getSellPrice();
}

/**
 * Compute buy grams / price from SafeGold live rate.
 * Pass either goldAmount (grams) or amountInr (rupees inclusive of GST intent).
 */
function computeBuyQuote({ currentPrice, applicableTax, goldAmount, amountInr }) {
  const rate = toNumber(currentPrice);
  const taxPct = toNumber(applicableTax) ?? 3;
  if (!rate || rate <= 0) {
    throw new AppError('Invalid SafeGold buy price', 502);
  }

  const rateInclGst = roundUp2(rate * (1 + taxPct / 100));

  const exactGramsQuote = (grams) => {
    const preGstBuyPrice = roundUp2(grams * rate);
    const buyPrice = roundUp2(grams * rateInclGst);
    return {
      pricing: 'exact_grams',
      goldAmount: grams,
      buyPrice,
      preGstBuyPrice,
      gstAmount: roundUp2(buyPrice - preGstBuyPrice),
      rateExGst: rate,
      rateInclGst,
      applicableTax: taxPct,
    };
  };

  if (goldAmount != null && goldAmount !== '') {
    const grams = roundDown4(toNumber(goldAmount));
    if (!grams || grams <= 0) {
      throw new AppError('Valid goldAmount (grams) is required', 400);
    }
    return exactGramsQuote(grams);
  }

  const inr = toNumber(amountInr);
  if (!inr || inr <= 0) {
    throw new AppError('Provide goldAmount (grams) or amountInr', 400);
  }

  const grams = roundDown4(inr / rateInclGst);
  if (!grams || grams <= 0) {
    throw new AppError('Amount too small to buy gold', 400);
  }

  // Rupee buys charge exactly what the user entered; grams are rounded down to 4 decimals.
  const buyPrice = Math.round(inr * 100) / 100;
  const preGstBuyPrice = Math.round((buyPrice / (1 + taxPct / 100)) * 100) / 100;
  return {
    pricing: 'exact_amount',
    goldAmount: grams,
    buyPrice,
    preGstBuyPrice,
    gstAmount: Math.round((buyPrice - preGstBuyPrice) * 100) / 100,
    rateExGst: rate,
    rateInclGst,
    applicableTax: taxPct,
    exactGramsFallback: exactGramsQuote(grams),
  };
}

function computeSellQuote({ currentPrice, goldAmount }) {
  const rate = toNumber(currentPrice);
  const grams = roundDown4(toNumber(goldAmount));
  if (!rate || rate <= 0) {
    throw new AppError('Invalid SafeGold sell price', 502);
  }
  if (!grams || grams <= 0) {
    throw new AppError('Valid goldAmount (grams) is required', 400);
  }

  return {
    goldAmount: grams,
    sellPrice: roundUp2(grams * rate),
    rateExGst: rate,
  };
}

/**
 * Normalize SafeGold buy-gold-verify payload into Macforr API shape.
 * SafeGold example:
 * { tx_id, rate_id, sg_rate, partner_rate, gold_amount, buy_price,
 *   pre_gst_buy_price, gst_amount, user_id }
 */
function mapBuyVerifyResponse(response, { quote, rateId, safegoldUserId, localTxId }) {
  const txId = toNumber(response?.tx_id ?? response?.id ?? response?.buy_tx_id);
  const goldAmount = toNumber(response?.gold_amount) ?? quote.goldAmount;
  const buyPrice = toNumber(response?.buy_price) ?? quote.buyPrice;
  const exactAmount = quote.pricing === 'exact_amount' && buyPrice === quote.buyPrice;
  const preGstBuyPrice = exactAmount
    ? quote.preGstBuyPrice
    : toNumber(response?.pre_gst_buy_price) ??
      quote.preGstBuyPrice ??
      roundUp2(goldAmount * (toNumber(response?.partner_rate ?? response?.sg_rate) || quote.rateExGst));
  const gstAmount = exactAmount
    ? quote.gstAmount
    : toNumber(response?.gst_amount) ??
      quote.gstAmount ??
      roundUp2(Math.max(0, buyPrice - preGstBuyPrice));
  const sgRate = toNumber(response?.sg_rate) ?? quote.rateExGst;
  const partnerRate = toNumber(response?.partner_rate) ?? quote.rateExGst;
  const resolvedRateId =
    response?.rate_id != null && String(response.rate_id).trim() !== ''
      ? String(response.rate_id)
      : String(rateId ?? '');

  return {
    localTxId,
    txId,
    rateId: resolvedRateId,
    sgRate,
    partnerRate,
    goldAmount,
    buyPrice,
    preGstBuyPrice,
    gstAmount,
    safegoldUserId: toNumber(response?.user_id) || safegoldUserId,
    // SafeGold snake_case mirror (same fields as partner API)
    tx_id: txId,
    rate_id: resolvedRateId,
    sg_rate: sgRate != null ? String(sgRate) : null,
    partner_rate: partnerRate != null ? String(partnerRate) : null,
    gold_amount: goldAmount != null ? String(goldAmount) : null,
    buy_price: buyPrice != null ? String(buyPrice) : null,
    pre_gst_buy_price: preGstBuyPrice,
    gst_amount: gstAmount,
    user_id: String(toNumber(response?.user_id) || safegoldUserId || ''),
    quote: {
      ...quote,
      rateId: resolvedRateId,
      goldAmount,
      buyPrice,
      preGstBuyPrice,
      gstAmount,
      rateExGst: partnerRate ?? quote.rateExGst,
    },
    safegold: response,
  };
}

async function buyVerify({ userId, payload = {} }) {
  const mapped = await requireMappedSafeGoldUser(userId);
  const price = await safegold.getBuyPrice();

  const rateId = payload.rateId ?? payload.rate_id ?? price.rate_id;
  const hasGrams = payload.goldAmount != null || payload.gold_amount != null;
  const computed = computeBuyQuote({
    currentPrice: price.current_price,
    applicableTax: price.applicable_tax,
    goldAmount: hasGrams ? (payload.goldAmount ?? payload.gold_amount) : undefined,
    amountInr: hasGrams
      ? undefined
      : (payload.amountInr ?? payload.amount_inr ?? payload.buyPrice ?? payload.buy_price),
  });
  const { exactGramsFallback, ...firstQuote } = computed;

  const verifyWith = (q) =>
    safegold.buyGoldVerify(mapped.safegold_user_id, {
      rate_id: String(rateId),
      gold_amount: String(q.goldAmount),
      buy_price: String(q.buyPrice),
    });

  let quote = firstQuote;
  let response;
  try {
    response = await verifyWith(quote);
  } catch (error) {
    // If SafeGold won't accept the exact rupee amount, price the same grams exactly instead.
    const rejected = error instanceof AppError && [400, 409].includes(error.statusCode);
    if (!exactGramsFallback || !rejected) throw error;
    console.warn(`[safegold] exact-amount buy rejected (${error.message}); using exact-grams price`);
    quote = exactGramsFallback;
    response = await verifyWith(quote);
  }
  const txId = toNumber(response?.tx_id ?? response?.id ?? response?.buy_tx_id);

  const mappedVerify = mapBuyVerifyResponse(response, {
    quote: {
      ...quote,
      rateValidity: price.rate_validity || null,
    },
    rateId,
    safegoldUserId: mapped.safegold_user_id,
    localTxId: null,
  });

  const inserted = await db('investor_gold_transactions')
    .insert({
      user_id: userId,
      safegold_user_id: mapped.safegold_user_id,
      type: 'buy',
      safegold_tx_id: txId,
      rate_id: mappedVerify.rateId,
      gold_amount: mappedVerify.goldAmount,
      price: mappedVerify.buyPrice,
      status: 'verified',
      verify_response: response,
    })
    .returning('id');

  const localTxId = inserted?.[0]?.id ?? inserted?.[0] ?? null;
  mappedVerify.localTxId = localTxId;
  return mappedVerify;
}

async function executeBuyConfirm({ userId, txId, pinCode }) {
  const mapped = await requireMappedSafeGoldUser(userId);
  const id = toNumber(txId);
  if (!id) {
    throw new AppError('txId is required', 400);
  }

  const existing = await db('investor_gold_transactions')
    .where({ user_id: userId, safegold_tx_id: id, type: 'buy' })
    .whereNull('deleted_at')
    .first();

  if (existing?.status === 'confirmed') {
    return {
      safegoldUserId: mapped.safegold_user_id,
      txId: id,
      safegold: existing.confirm_response,
      alreadyConfirmed: true,
    };
  }

  const resolvedPin = String(pinCode || mapped.pin_code || '').trim();
  if (!resolvedPin || !/^\d{6}$/.test(resolvedPin)) {
    throw new AppError('Valid 6-digit pincode is required', 400);
  }

  const response = await safegold.buyGoldConfirm(mapped.safegold_user_id, {
    tx_id: id,
    pincode: resolvedPin,
  });

  await db('investor_gold_transactions')
    .where({ user_id: userId, safegold_tx_id: id, type: 'buy' })
    .whereNull('deleted_at')
    .update({
      status: 'confirmed',
      confirm_response: response,
      updated_at: db.fn.now(),
    });

  return {
    safegoldUserId: mapped.safegold_user_id,
    txId: id,
    safegold: response,
  };
}

async function buyConfirm({ userId, payload = {} }) {
  const txId = toNumber(payload.txId ?? payload.tx_id);
  if (!txId) {
    throw new AppError('txId is required', 400);
  }

  const tx = await db('investor_gold_transactions')
    .where({ user_id: userId, safegold_tx_id: txId, type: 'buy' })
    .whereNull('deleted_at')
    .first();
  if (!tx) {
    throw new AppError('Gold purchase not found', 404);
  }
  if (tx.status === 'confirmed') {
    return executeBuyConfirm({ userId, txId, pinCode: payload.pincode || payload.pinCode });
  }

  const payment = await db('razorpay_payments')
    .where({ purpose: 'gold_buy', reference_id: String(tx.id), status: 'paid' })
    .orderBy('id', 'desc')
    .first();
  if (!payment) {
    throw new AppError(
      'Payment is required before confirming this gold purchase. Call POST /gold/buy/:txId/pay.',
      402
    );
  }

  return executeBuyConfirm({
    userId,
    txId,
    pinCode: payload.pincode || payload.pinCode || payload.pin_code,
  });
}

async function startGoldBuyPayment({ userId, txId, payload = {} }) {
  const mapped = await requireMappedSafeGoldUser(userId);
  const id = toNumber(txId);
  if (!id) throw new AppError('Valid txId is required', 400);

  const tx = await db('investor_gold_transactions')
    .where({ user_id: userId, safegold_tx_id: id, type: 'buy' })
    .whereNull('deleted_at')
    .first();
  if (!tx) {
    throw new AppError('Gold purchase not found. Call buy verify first.', 404);
  }
  if (tx.status === 'confirmed') {
    throw new AppError('This purchase is already confirmed', 400);
  }
  if (tx.status !== 'verified') {
    throw new AppError('Verify the buy before paying', 400);
  }

  const pinCode = String(
    payload.pincode || payload.pinCode || payload.pin_code || mapped.pin_code || ''
  ).trim();
  if (!pinCode || !/^\d{6}$/.test(pinCode)) {
    throw new AppError('Valid 6-digit pincode is required', 400);
  }

  const paymentsService = require('../../../shared/services/payments.service');
  const checkout = await paymentsService.createPaymentCheckout({
    userId,
    purpose: 'gold_buy',
    referenceId: String(tx.id),
    amountRupees: tx.price,
    receipt: `gold_${tx.id}`,
    notes: { purpose: 'gold_buy', txId: String(id) },
    meta: {
      txId: id,
      userId,
      pincode: pinCode,
      buyPrice: Number(tx.price),
    },
  });

  return {
    txId: id,
    localTxId: tx.id,
    buyPrice: Number(tx.price),
    payment: checkout,
    message: 'Complete payment to confirm this gold purchase',
  };
}

async function verifyGoldBuyPayment({ userId, txId, payload = {} }) {
  const id = toNumber(txId);
  const tx = await db('investor_gold_transactions')
    .where({ user_id: userId, safegold_tx_id: id, type: 'buy' })
    .whereNull('deleted_at')
    .first();
  if (!tx) {
    throw new AppError('Gold purchase not found', 404);
  }

  const paymentsService = require('../../../shared/services/payments.service');
  await paymentsService.verifyCheckout({
    userId,
    orderId: payload.razorpayOrderId || payload.razorpay_order_id,
    paymentId: payload.razorpayPaymentId || payload.razorpay_payment_id,
    signature: payload.razorpaySignature || payload.razorpay_signature,
  });

  const updated = await db('investor_gold_transactions')
    .where({ id: tx.id })
    .first();

  return {
    txId: id,
    localTxId: tx.id,
    status: updated?.status || null,
    safegold: updated?.confirm_response || null,
    message: 'Payment captured and gold purchase confirmed',
  };
}

async function confirmVerifiedBuy({ userId, payload = {} }) {
  return executeBuyConfirm({
    userId,
    txId: payload.txId ?? payload.tx_id,
    pinCode: payload.pincode || payload.pinCode || payload.pin_code,
  });
}

async function fulfillGoldPayment(payment) {
  const meta = payment.meta || {};
  const tx = await db('investor_gold_transactions')
    .where({ id: payment.reference_id })
    .whereNull('deleted_at')
    .first();
  if (!tx) {
    throw new AppError('Gold purchase not found', 404);
  }
  if (tx.status === 'confirmed') return;

  await executeBuyConfirm({
    userId: tx.user_id,
    txId: meta.txId || tx.safegold_tx_id,
    pinCode: meta.pincode,
  });
}

async function buyStatus({ userId, txId }) {
  const mapped = await requireMappedSafeGoldUser(userId);
  const id = toNumber(txId);
  if (!id) throw new AppError('Valid txId is required', 400);

  const response = await safegold.buyOrderStatus(id);

  await db('investor_gold_transactions')
    .where({ user_id: userId, safegold_tx_id: id, type: 'buy' })
    .whereNull('deleted_at')
    .update({
      status: String(response?.status ?? response?.order_status ?? 'unknown'),
      status_response: response,
      updated_at: db.fn.now(),
    });

  return {
    safegoldUserId: mapped.safegold_user_id,
    txId: id,
    safegold: response,
  };
}

async function getInvoice({ userId, txId }) {
  await requireMappedSafeGoldUser(userId);
  const id = toNumber(txId);
  if (!id) throw new AppError('Valid txId is required', 400);
  const response = await safegold.fetchInvoice(id);
  return { txId: id, safegold: response };
}

async function sellVerify({ userId, payload = {} }) {
  const mapped = await requireMappedSafeGoldUser(userId);
  const price = await safegold.getSellPrice();
  const rateId = payload.rateId ?? payload.rate_id ?? price.rate_id;

  const quote = computeSellQuote({
    currentPrice: price.current_price ?? price.sell_price ?? price.price,
    goldAmount: payload.goldAmount ?? payload.gold_amount,
  });

  // Allow explicit sell_price override only when goldAmount provided and client wants exact match
  const sellPrice =
    payload.sellPrice != null || payload.sell_price != null
      ? roundUp2(toNumber(payload.sellPrice ?? payload.sell_price))
      : quote.sellPrice;

  const verifyBody = {
    rate_id: String(rateId),
    gold_amount: String(quote.goldAmount),
    sell_price: String(sellPrice),
  };

  const response = await safegold.sellGoldVerify(mapped.safegold_user_id, verifyBody);
  const txId = toNumber(response?.tx_id ?? response?.id ?? response?.sell_tx_id);

  const inserted = await db('investor_gold_transactions')
    .insert({
      user_id: userId,
      safegold_user_id: mapped.safegold_user_id,
      type: 'sell',
      safegold_tx_id: txId,
      rate_id: String(rateId),
      gold_amount: quote.goldAmount,
      price: sellPrice,
      status: 'verified',
      verify_response: response,
    })
    .returning('id');

  const localTxId = inserted?.[0]?.id ?? inserted?.[0] ?? null;

  return {
    localTxId,
    safegoldUserId: mapped.safegold_user_id,
    txId,
    quote: {
      ...quote,
      sellPrice,
      rateId,
      rateValidity: price.rate_validity || null,
    },
    safegold: response,
  };
}

async function sellConfirm({ userId, payload = {} }) {
  const mapped = await requireMappedSafeGoldUser(userId);
  const txId = toNumber(payload.txId ?? payload.tx_id);
  if (!txId) {
    throw new AppError('txId is required', 400);
  }

  const response = await safegold.sellGoldConfirm(mapped.safegold_user_id, {
    tx_id: String(txId),
  });

  await db('investor_gold_transactions')
    .where({ user_id: userId, safegold_tx_id: txId, type: 'sell' })
    .whereNull('deleted_at')
    .update({
      status: 'confirmed',
      confirm_response: response,
      updated_at: db.fn.now(),
    });

  return {
    safegoldUserId: mapped.safegold_user_id,
    txId,
    safegold: response,
  };
}

async function sellStatus({ userId, txId }) {
  const mapped = await requireMappedSafeGoldUser(userId);
  const id = toNumber(txId);
  if (!id) throw new AppError('Valid txId is required', 400);

  const response = await safegold.sellOrderStatus(id);

  await db('investor_gold_transactions')
    .where({ user_id: userId, safegold_tx_id: id, type: 'sell' })
    .whereNull('deleted_at')
    .update({
      status: String(response?.status ?? response?.order_status ?? 'unknown'),
      status_response: response,
      updated_at: db.fn.now(),
    });

  return {
    safegoldUserId: mapped.safegold_user_id,
    txId: id,
    safegold: response,
  };
}

module.exports = {
  register,
  getWallet,
  listTransactions,
  getBuyPrice,
  getSellPrice,
  buyVerify,
  buyConfirm,
  confirmVerifiedBuy,
  startGoldBuyPayment,
  verifyGoldBuyPayment,
  fulfillGoldPayment,
  buyStatus,
  getInvoice,
  sellVerify,
  sellConfirm,
  sellStatus,
  computeBuyQuote,
  computeSellQuote,
};
