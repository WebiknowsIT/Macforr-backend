const AppError = require('../../errors/AppError');
const { decrypt, encrypt, looksLikeCipherPayload } = require('./safegold.crypto');
const mock = require('./safegold.mock');

function getConfig() {
  const baseUrl = String(process.env.SAFEGOLD_BASE_URL || 'https://partners-staging.safegold.com')
    .trim()
    .replace(/\/+$/, '');
  const accessToken = String(process.env.SAFEGOLD_ACCESS_TOKEN || '').trim();
  const timeoutMs = Number(process.env.SAFEGOLD_TIMEOUT_MS || 30000);

  return { baseUrl, accessToken, timeoutMs };
}

function canUseStub() {
  return mock.isSafeGoldMockEnabled();
}

function assertConfigured() {
  if (canUseStub()) {
    return;
  }

  const { accessToken } = getConfig();
  if (!accessToken) {
    throw new AppError('SafeGold is not configured (SAFEGOLD_ACCESS_TOKEN)', 503);
  }
}

function mapHttpStatus(status) {
  if (status === 400 || status === 401 || status === 403 || status === 404 || status === 409) {
    return status;
  }
  if (status === 504) return 504;
  return 502;
}

function extractErrorMessage(payload, fallback) {
  if (!payload || typeof payload !== 'object') return fallback;
  return (
    payload.message ||
    payload.error ||
    payload.code_description ||
    payload.description ||
    (typeof payload.data === 'string' && payload.data.length < 200 ? payload.data : null) ||
    fallback
  );
}

/**
 * @param {{ path: string, method?: string, body?: object|null, encryptBody?: boolean, errorMessage?: string }} opts
 */
async function safegoldRequest({
  path,
  method = 'GET',
  body = undefined,
  encryptBody = false,
  errorMessage = 'SafeGold request failed',
}) {
  assertConfigured();
  const { baseUrl, accessToken, timeoutMs } = getConfig();

  const controller = timeoutMs > 0 ? new AbortController() : null;
  const timer =
    controller && timeoutMs > 0 ? setTimeout(() => controller.abort(), timeoutMs) : null;

  let response;
  let payload = null;

  try {
    const headers = {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/json',
    };

    let requestBody;
    if (body !== undefined) {
      headers['Content-Type'] = 'application/json';
      requestBody = encryptBody
        ? JSON.stringify({ data: encrypt(body, accessToken) })
        : JSON.stringify(body);
    }

    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      ...(requestBody !== undefined ? { body: requestBody } : {}),
      ...(controller ? { signal: controller.signal } : {}),
    });

    payload = await response.json().catch(() => null);

    if (looksLikeCipherPayload(payload)) {
      try {
        payload = decrypt(payload.data, accessToken);
      } catch (err) {
        console.error(`[safegold] decrypt failed path=${path} error=${err.message}`);
        throw new AppError('Unable to decrypt SafeGold response', 502);
      }
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (error.name === 'AbortError') {
      throw new AppError('SafeGold request timed out', 504);
    }
    console.error(`[safegold] ${path} failed host=${baseUrl} error=${error.message}`);
    throw new AppError(errorMessage, 502);
  } finally {
    if (timer) clearTimeout(timer);
  }

  if (!response.ok) {
    throw new AppError(
      extractErrorMessage(payload, errorMessage),
      mapHttpStatus(response.status),
      payload
    );
  }

  return payload;
}

async function createUser(payload) {
  if (canUseStub()) {
    return mock.stubCreateUser(payload);
  }

  return safegoldRequest({
    path: '/v1/users',
    method: 'POST',
    body: payload,
    errorMessage: 'Unable to register SafeGold user',
  });
}

async function getUser(safegoldUserId) {
  if (canUseStub()) {
    return mock.stubGetUser(safegoldUserId);
  }

  return safegoldRequest({
    path: `/v1/users/${safegoldUserId}`,
    errorMessage: 'Unable to fetch SafeGold wallet',
  });
}

async function listUserTransactions(safegoldUserId) {
  if (canUseStub()) {
    return mock.stubListUserTransactions(safegoldUserId);
  }

  return safegoldRequest({
    path: `/v1/users/${safegoldUserId}/transactions`,
    errorMessage: 'Unable to fetch SafeGold transactions',
  });
}

async function getBuyPrice() {
  if (canUseStub()) {
    return mock.stubBuyPrice();
  }

  return safegoldRequest({
    path: '/v1/buy-price',
    errorMessage: 'Unable to fetch SafeGold buy price',
  });
}

async function buyGoldVerify(safegoldUserId, payload) {
  if (canUseStub()) {
    return mock.stubBuyGoldVerify(safegoldUserId, payload);
  }

  return safegoldRequest({
    path: `/v4/users/${safegoldUserId}/buy-gold-verify`,
    method: 'POST',
    body: payload,
    errorMessage: 'Unable to verify SafeGold buy order',
  });
}

async function buyGoldConfirm(safegoldUserId, payload) {
  if (canUseStub()) {
    return mock.stubBuyGoldConfirm(safegoldUserId, payload);
  }

  return safegoldRequest({
    path: `/v1/users/${safegoldUserId}/buy-gold-confirm`,
    method: 'POST',
    body: payload,
    errorMessage: 'Unable to confirm SafeGold buy order',
  });
}

async function buyOrderStatus(txId) {
  if (canUseStub()) {
    return mock.stubBuyOrderStatus(txId);
  }

  return safegoldRequest({
    path: `/v1/buy-gold/${txId}/order-status`,
    errorMessage: 'Unable to fetch SafeGold buy order status',
  });
}

async function fetchInvoice(txId) {
  if (canUseStub()) {
    return mock.stubFetchInvoice(txId);
  }

  return safegoldRequest({
    path: `/v1/transactions/${txId}/fetch-invoice`,
    errorMessage: 'Unable to fetch SafeGold invoice',
  });
}

async function getSellPrice() {
  if (canUseStub()) {
    return mock.stubSellPrice();
  }

  return safegoldRequest({
    path: '/v1/sell-price',
    errorMessage: 'Unable to fetch SafeGold sell price',
  });
}

async function sellGoldVerify(safegoldUserId, payload) {
  if (canUseStub()) {
    return mock.stubSellGoldVerify(safegoldUserId, payload);
  }

  return safegoldRequest({
    path: `/v4/users/${safegoldUserId}/sell-gold-verify`,
    method: 'POST',
    body: payload,
    errorMessage: 'Unable to verify SafeGold sell order',
  });
}

async function sellGoldConfirm(safegoldUserId, payload) {
  if (canUseStub()) {
    return mock.stubSellGoldConfirm(safegoldUserId, payload);
  }

  return safegoldRequest({
    path: `/v1/users/${safegoldUserId}/sell-gold-confirm`,
    method: 'POST',
    body: payload,
    errorMessage: 'Unable to confirm SafeGold sell order',
  });
}

async function sellOrderStatus(txId) {
  if (canUseStub()) {
    return mock.stubSellOrderStatus(txId);
  }

  return safegoldRequest({
    path: `/v1/sell-gold/${txId}/order-status`,
    errorMessage: 'Unable to fetch SafeGold sell order status',
  });
}

module.exports = {
  getConfig,
  safegoldRequest,
  createUser,
  getUser,
  listUserTransactions,
  getBuyPrice,
  buyGoldVerify,
  buyGoldConfirm,
  buyOrderStatus,
  fetchInvoice,
  getSellPrice,
  sellGoldVerify,
  sellGoldConfirm,
  sellOrderStatus,
  logSafeGoldMockWarning: mock.logSafeGoldMockWarning,
  isSafeGoldMockEnabled: mock.isSafeGoldMockEnabled,
};
