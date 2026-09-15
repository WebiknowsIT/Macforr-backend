const crypto = require('crypto');

/**
 * SafeGold AES helpers.
 * Key = UTF-8 bytes of MD5(accessToken).hex (32 bytes) → AES-256-CBC.
 * Ciphertext = Base64(IV[16] || encryptedBytes).
 */

function deriveKey(accessToken) {
  const token = String(accessToken || '').trim();
  if (!token) {
    throw new Error('SafeGold access token is required for crypto');
  }

  return Buffer.from(crypto.createHash('md5').update(token).digest('hex'), 'utf8');
}

function encrypt(plainObject, accessToken) {
  const key = deriveKey(accessToken);
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv('aes-256-cbc', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(plainObject), 'utf8'),
    cipher.final(),
  ]);

  return Buffer.concat([iv, encrypted]).toString('base64');
}

function decrypt(dataBase64, accessToken) {
  const key = deriveKey(accessToken);
  const buf = Buffer.from(String(dataBase64 || ''), 'base64');

  if (buf.length < 17 || buf.length % 16 !== 0) {
    throw new Error('Invalid SafeGold ciphertext');
  }

  const iv = buf.subarray(0, 16);
  const encrypted = buf.subarray(16);
  const decipher = crypto.createDecipheriv('aes-256-cbc', key, iv);
  const plain = Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');

  try {
    return JSON.parse(plain);
  } catch {
    return plain;
  }
}

function looksLikeCipherPayload(payload) {
  return (
    payload &&
    typeof payload === 'object' &&
    typeof payload.data === 'string' &&
    Object.keys(payload).length === 1 &&
    payload.data.length > 24
  );
}

module.exports = {
  deriveKey,
  encrypt,
  decrypt,
  looksLikeCipherPayload,
};
