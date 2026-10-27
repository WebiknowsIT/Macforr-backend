const fs = require('fs');
const path = require('path');

let app = null;
let initTried = false;
let messaging = null;
let initError = null;
let projectId = null;

function loadServiceAccount() {
  const filePath = String(process.env.FIREBASE_SERVICE_ACCOUNT_PATH || '').trim();
  if (filePath) {
    const resolved = path.isAbsolute(filePath) ? filePath : path.resolve(process.cwd(), filePath);
    if (!fs.existsSync(resolved)) {
      console.warn(`Firebase service account file not found: ${resolved}`);
      return null;
    }
    return JSON.parse(fs.readFileSync(resolved, 'utf8'));
  }

  const rawJson = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '').trim();
  if (rawJson) {
    return JSON.parse(rawJson);
  }

  const projectId = String(process.env.FIREBASE_PROJECT_ID || '').trim();
  const clientEmail = String(process.env.FIREBASE_CLIENT_EMAIL || '').trim();
  const privateKey = String(process.env.FIREBASE_PRIVATE_KEY || '')
    .trim()
    .replace(/\\n/g, '\n');
  if (projectId && clientEmail && privateKey) {
    return {
      project_id: projectId,
      client_email: clientEmail,
      private_key: privateKey,
    };
  }

  return null;
}

function getMessagingClient() {
  if (initTried) return messaging;
  initTried = true;

  try {
    const serviceAccount = loadServiceAccount();
    if (!serviceAccount) return null;

    if (!serviceAccount.private_key || !serviceAccount.client_email) {
      initError = 'google.json is not a Firebase service account key. It must include private_key and client_email.';
      console.warn(`Firebase push: ${initError}`);
      return null;
    }

    const { initializeApp, cert } = require('firebase-admin/app');
    const { getMessaging } = require('firebase-admin/messaging');
    const databaseURL = String(process.env.FIREBASE_DATABASE_URL || '').trim();
    app = initializeApp({
      credential: cert(serviceAccount),
      ...(databaseURL ? { databaseURL } : {}),
    });
    messaging = getMessaging(app);
    projectId = serviceAccount.project_id || null;
    return messaging;
  } catch (error) {
    initError = error.message;
    console.error('Firebase push init failed:', error.message);
    return null;
  }
}

function isConfigured() {
  return Boolean(getMessagingClient());
}

function logFirebaseWarning() {
  if (isConfigured()) {
    console.log('Firebase push: enabled');
    return;
  }
  if (initError) {
    console.warn(`Firebase push: disabled. ${initError} In-app notifications still save.`);
    return;
  }
  console.warn(
    'Firebase push: not configured. In-app notifications still save. Set FIREBASE_SERVICE_ACCOUNT_PATH to send pushes while the app is closed.'
  );
}

const INVALID_TOKEN_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
  'messaging/invalid-argument',
]);

function getRealtimeDatabase() {
  if (!getMessagingClient() || !app) return null;
  if (!String(process.env.FIREBASE_DATABASE_URL || '').trim()) return null;
  const { getDatabase } = require('firebase-admin/database');
  return getDatabase(app);
}

/**
 * channelId: Android notification channel created by the app.
 * threadId: groups pushes from one conversation (Android tag / iOS thread-id).
 */
async function sendMulticast({ tokens, title, body, data, channelId, threadId }) {
  const client = getMessagingClient();
  if (!client || !tokens.length) {
    return { sent: 0, invalidTokens: [], skipped: true };
  }

  const androidNotification = { sound: 'default' };
  if (channelId) androidNotification.channelId = channelId;
  if (threadId) androidNotification.tag = threadId;

  const aps = { sound: 'default' };
  if (threadId) aps['thread-id'] = threadId;

  const response = await client.sendEachForMulticast({
    tokens,
    notification: { title, body },
    data,
    android: {
      priority: 'high',
      notification: androidNotification,
    },
    apns: {
      headers: { 'apns-priority': '10' },
      payload: { aps },
    },
  });

  const invalidTokens = [];
  response.responses.forEach((item, index) => {
    if (item.success) return;
    const code = item.error && item.error.code;
    if (INVALID_TOKEN_CODES.has(code)) {
      invalidTokens.push(tokens[index]);
    } else if (item.error) {
      console.error('Firebase push failed:', item.error.message);
    }
  });

  return {
    sent: response.successCount,
    invalidTokens,
    skipped: false,
  };
}

function getStatus() {
  const configured = isConfigured();
  return {
    configured,
    projectId,
    error: configured ? null : initError,
  };
}

async function sendToToken({ token, title, body, data }) {
  const client = getMessagingClient();
  if (!client) {
    return { success: false, errorCode: 'firebase/not-configured', errorMessage: initError || 'Firebase is not configured' };
  }

  try {
    const messageId = await client.send({
      token,
      notification: { title, body },
      data,
      android: {
        priority: 'high',
        notification: { sound: 'default' },
      },
      apns: {
        headers: { 'apns-priority': '10' },
        payload: { aps: { sound: 'default' } },
      },
    });
    return { success: true, messageId };
  } catch (error) {
    return {
      success: false,
      errorCode: error.code || null,
      errorMessage: error.message,
    };
  }
}

module.exports = {
  getRealtimeDatabase,
  getStatus,
  isConfigured,
  logFirebaseWarning,
  sendMulticast,
  sendToToken,
};
