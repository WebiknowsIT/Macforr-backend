/**
 * Local SafeGold fixtures when SAFEGOLD_MOCK=true (disabled in production).
 */

const mockState = {
  nextUserId: 900001,
  nextTxId: 800001,
  users: new Map(), // safegoldUserId -> wallet
  txs: new Map(), // txId -> record
};

function isSafeGoldMockEnabled() {
  if (process.env.NODE_ENV === 'production') {
    return false;
  }

  const value = String(process.env.SAFEGOLD_MOCK || '').trim().toLowerCase();
  return ['1', 'true', 'yes', 'on'].includes(value);
}

function logSafeGoldMockWarning() {
  if (!isSafeGoldMockEnabled()) {
    return;
  }

  console.warn(
    '[SAFEGOLD_MOCK] ON — buy/sell/register/wallet use local fixtures (disabled when NODE_ENV=production)'
  );
}

function rateValidityMinutesFromNow(minutes = 7) {
  const d = new Date(Date.now() + minutes * 60 * 1000);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function stubBuyPrice() {
  return {
    current_price: 5206.96,
    applicable_tax: 3,
    rate_id: 'mock-buy-rate-1',
    rate_validity: rateValidityMinutesFromNow(7),
    _mock: true,
  };
}

function stubSellPrice() {
  return {
    current_price: 4975.5,
    rate_id: 23454601,
    rate_validity: rateValidityMinutesFromNow(7),
    _mock: true,
  };
}

function stubCreateUser(payload = {}) {
  const id = mockState.nextUserId++;
  const wallet = {
    id,
    name: payload.name || 'Mock Investor',
    mobile_no: String(payload.mobile_no || ''),
    pincode: String(payload.pin_code || ''),
    email: payload.email || null,
    gold_balance: '0.0000',
    kyc_requirement: {
      identity_required: 0,
      pan_required: 0,
    },
    _mock: true,
  };
  mockState.users.set(id, wallet);
  return { ...wallet };
}

function stubGetUser(safegoldUserId) {
  const id = Number(safegoldUserId);
  const existing = mockState.users.get(id);
  if (existing) {
    return { ...existing, _mock: true };
  }

  const wallet = {
    id,
    name: 'Mock Investor',
    mobile_no: '9999999999',
    pincode: '400001',
    email: 'mock@safegold.local',
    gold_balance: '0.0000',
    kyc_requirement: { identity_required: 0, pan_required: 0 },
    _mock: true,
  };
  mockState.users.set(id, wallet);
  return { ...wallet };
}

function stubListUserTransactions(safegoldUserId) {
  const id = Number(safegoldUserId);
  const items = [];
  for (const tx of mockState.txs.values()) {
    if (Number(tx.safegold_user_id) === id) {
      items.push({ ...tx });
    }
  }
  return items.length ? items : [];
}

function stubBuyGoldVerify(safegoldUserId, payload = {}) {
  const txId = mockState.nextTxId++;
  const goldAmount = Number(payload.gold_amount || 0);
  const buyPrice = Number(payload.buy_price || 0);
  const rate = Number(stubBuyPrice().current_price);
  const preGstBuyPrice = Math.ceil(goldAmount * rate * 100) / 100;
  const gstAmount = Math.round((buyPrice - preGstBuyPrice) * 100) / 100 || Math.round(preGstBuyPrice * 0.03 * 100) / 100;
  const resolvedBuyPrice = buyPrice || Math.round((preGstBuyPrice + gstAmount) * 100) / 100;

  const record = {
    tx_id: txId,
    rate_id: payload.rate_id != null ? String(payload.rate_id) : '',
    sg_rate: String(rate),
    partner_rate: String(rate),
    gold_amount: String(goldAmount),
    buy_price: String(resolvedBuyPrice),
    pre_gst_buy_price: preGstBuyPrice,
    gst_amount: gstAmount > 0 ? gstAmount : Math.round(preGstBuyPrice * 0.03 * 100) / 100,
    user_id: String(safegoldUserId),
    safegold_user_id: Number(safegoldUserId),
    type: 'buy',
    status: 0,
    _mock: true,
  };
  mockState.txs.set(txId, record);
  return { ...record };
}

function stubBuyGoldConfirm(safegoldUserId, payload = {}) {
  const txId = Number(payload.tx_id);
  const tx = mockState.txs.get(txId);
  if (tx) {
    tx.status = 1;
    tx.confirmed = true;
  }

  const user = stubGetUser(safegoldUserId);
  const grams = Number(tx?.gold_amount || 0);
  user.gold_balance = (Number(user.gold_balance || 0) + grams).toFixed(4);
  mockState.users.set(Number(safegoldUserId), user);

  return { tx_id: txId, status: 1, message: 'Buy confirmed (mock)', _mock: true };
}

function stubBuyOrderStatus(txId) {
  const tx = mockState.txs.get(Number(txId));
  return {
    tx_id: Number(txId),
    status: tx?.status ?? 1,
    order_status: tx?.status === 1 ? 'success' : 'pending',
    _mock: true,
  };
}

function stubFetchInvoice(txId) {
  return {
    tx_id: Number(txId),
    link: `https://www.safegold.com/display/buy-invoice?mock=${txId}`,
    invoice_id: `SG-MOCK-${txId}`,
    _mock: true,
  };
}

function stubSellGoldVerify(safegoldUserId, payload = {}) {
  const txId = mockState.nextTxId++;
  const record = {
    tx_id: txId,
    safegold_user_id: Number(safegoldUserId),
    type: 'sell',
    rate_id: payload.rate_id,
    gold_amount: payload.gold_amount,
    sell_price: payload.sell_price,
    status: 0,
    _mock: true,
  };
  mockState.txs.set(txId, record);
  return { tx_id: txId, status: 0, _mock: true };
}

function stubSellGoldConfirm(safegoldUserId, payload = {}) {
  const txId = Number(payload.tx_id);
  const tx = mockState.txs.get(txId);
  if (tx) {
    tx.status = 1;
    tx.confirmed = true;
  }

  const user = stubGetUser(safegoldUserId);
  const grams = Number(tx?.gold_amount || 0);
  const next = Math.max(0, Number(user.gold_balance || 0) - grams);
  user.gold_balance = next.toFixed(4);
  mockState.users.set(Number(safegoldUserId), user);

  return { tx_id: txId, status: 1, message: 'Sell confirmed (mock)', _mock: true };
}

function stubSellOrderStatus(txId) {
  const tx = mockState.txs.get(Number(txId));
  return {
    tx_id: Number(txId),
    status: tx?.status ?? 1,
    order_status: tx?.status === 1 ? 'success' : 'pending',
    _mock: true,
  };
}

module.exports = {
  isSafeGoldMockEnabled,
  logSafeGoldMockWarning,
  stubBuyPrice,
  stubSellPrice,
  stubCreateUser,
  stubGetUser,
  stubListUserTransactions,
  stubBuyGoldVerify,
  stubBuyGoldConfirm,
  stubBuyOrderStatus,
  stubFetchInvoice,
  stubSellGoldVerify,
  stubSellGoldConfirm,
  stubSellOrderStatus,
};
