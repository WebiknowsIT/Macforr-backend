const fs = require('fs');
const path = require('path');

let app = null;
let initTried = false;
let messaging = null;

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

function getMessaging() {
  if (initTried) return messaging;
  initTried = true;

  const serviceAccount = loadServiceAccount();
  if (!serviceAccount) return null;

  const admin = require('firebase-admin');
  app = admin.initializeApp({
    credential: admin.credential.cert(serviceAccount),
  });
  messaging = admin.messaging(app);
  return messaging;
}

function isConfigured() {
  return Boolean(getMessaging());
}

function logFirebaseWarning() {
  if (isConfigured()) {
    console.log('Firebase push: enabled');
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

async function sendMulticast({ tokens, title, body, data }) {
  const client = getMessaging();
  if (!client || !tokens.length) {
    return { sent: 0, invalidTokens: [], skipped: true };
  }

  const response = await client.sendEachForMulticast({
    tokens,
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

module.exports = {
  isConfigured,
  logFirebaseWarning,
  sendMulticast,
};
