const db = require('../../config/db');
const AppError = require('../errors/AppError');
const firebase = require('../integrations/firebase/firebase.client');

function normalizeToken(token) {
  const value = String(token || '').trim();
  if (value.length < 20 || value.length > 4096) {
    throw new AppError('Push token is invalid', 400);
  }
  return value;
}

function stringifyData(data) {
  const out = {};
  Object.entries(data || {}).forEach(([key, value]) => {
    if (value == null || value === '') return;
    out[key] = typeof value === 'string' ? value : JSON.stringify(value);
  });
  return out;
}

async function registerPushToken({ userId, token }) {
  const cleanToken = normalizeToken(token);
  const existing = await db('user_push_tokens').where({ token: cleanToken }).first();

  if (existing) {
    await db('user_push_tokens').where({ id: existing.id }).update({
      user_id: userId,
      deleted_at: null,
      updated_at: db.fn.now(),
    });
  } else {
    await db('user_push_tokens').insert({
      user_id: userId,
      token: cleanToken,
      created_at: db.fn.now(),
      updated_at: db.fn.now(),
    });
  }

  return {
    pushConfigured: firebase.isConfigured(),
  };
}

async function removePushToken({ userId, token }) {
  const cleanToken = normalizeToken(token);
  await db('user_push_tokens')
    .where({ user_id: userId, token: cleanToken })
    .whereNull('deleted_at')
    .update({
      deleted_at: db.fn.now(),
      updated_at: db.fn.now(),
    });

  return { removed: true };
}

async function notifyUser({ userId, title, body, data }) {
  const rows = await db('user_push_tokens')
    .where({ user_id: userId })
    .whereNull('deleted_at')
    .select('token');
  const tokens = rows.map((row) => row.token).filter(Boolean);
  if (!tokens.length || !firebase.isConfigured()) {
    return { sent: 0, skipped: true };
  }

  const result = await firebase.sendMulticast({
    tokens,
    title,
    body,
    data: stringifyData(data),
  });

  if (result.invalidTokens.length) {
    await db('user_push_tokens')
      .whereIn('token', result.invalidTokens)
      .whereNull('deleted_at')
      .update({
        deleted_at: db.fn.now(),
        updated_at: db.fn.now(),
      });
  }

  return result;
}

module.exports = {
  registerPushToken,
  removePushToken,
  notifyUser,
};
