const db = require('../../../config/db');
const AppError = require('../../../shared/errors/AppError');
const firebase = require('../../../shared/integrations/firebase/firebase.client');
const pushService = require('../../../shared/services/push.service');
const analyticsService = require('./analytics.service');
const { resolvePublicUploadUrl } = require('../../../shared/middlewares/upload.middleware');

const CHAT_KIND = 'chat_message';
const CHAT_CHANNEL_ID = 'chat_messages';
const BODY_MAX = 200;
const RTDB_KEY_PATTERN = /^[^.#$/[\]\s]{1,200}$/;

function chatRoot() {
  return String(process.env.FIREBASE_CHAT_ROOT || 'chats').trim().replace(/^\/+|\/+$/g, '') || 'chats';
}

function chatRoute() {
  return String(process.env.CHAT_SCREEN_ROUTE || '/networking/ChatScreen').trim();
}

// Which id the app stores as senderId / receiverId: corporate (default) or user.
function participantIdType() {
  return String(process.env.CHAT_PARTICIPANT_ID || 'corporate').trim().toLowerCase() === 'user'
    ? 'user'
    : 'corporate';
}

function participantId(corporate) {
  return participantIdType() === 'user' ? String(corporate.user_id) : String(corporate.id);
}

function readKey(value, label) {
  const key = String(value || '').trim();
  if (!RTDB_KEY_PATTERN.test(key)) {
    throw new AppError(`Valid ${label} is required`, 400);
  }
  return key;
}

function messageBody(message) {
  const text = String(message.text || '').replace(/\s+/g, ' ').trim();
  if (text) return text.slice(0, BODY_MAX);

  const type = String(message.type || message.messageType || '').toLowerCase();
  if (type === 'image' || message.imageUrl || message.image) return 'Sent a photo';
  if (type === 'video' || message.videoUrl) return 'Sent a video';
  if (message.fileUrl || message.file || message.attachment || message.attachmentUrl || type === 'file') {
    return 'Sent a file';
  }
  return 'Sent a message';
}

async function loadCorporate(where) {
  return db('corporates as c')
    .leftJoin('users as u', 'u.id', 'c.user_id')
    .where(where)
    .whereNull('c.deleted_at')
    .whereNull('u.deleted_at')
    .select('c.id', 'c.user_id', 'c.status', 'c.company_name', 'c.logo_url', 'u.phone')
    .first();
}

/**
 * Sends the push for one chat message already written to the Realtime Database.
 * The sender is the logged-in company; the message must name it as senderId.
 */
async function notifyChatMessage({ userId, conversationId, messageId }) {
  const conversationKey = readKey(conversationId, 'conversationId');
  const messageKey = readKey(messageId, 'messageId');

  const database = firebase.getRealtimeDatabase();
  if (!database) {
    throw new AppError('Chat notifications are not configured (Firebase / FIREBASE_DATABASE_URL)', 503);
  }

  const sender = await loadCorporate({ 'c.user_id': userId });
  if (!sender) {
    throw new AppError('Corporate profile not found', 404);
  }

  const messagePath = `${chatRoot()}/${conversationKey}/messages/${messageKey}`;
  const snapshot = await database.ref(messagePath).once('value');
  const message = snapshot.val();
  if (!message || typeof message !== 'object') {
    throw new AppError('Chat message not found', 404);
  }

  const senderParticipantId = participantId(sender);
  if (String(message.senderId) !== senderParticipantId) {
    throw new AppError('You can only send notifications for your own messages', 403);
  }

  const receiverId = String(message.receiverId || '').trim();
  if (!receiverId || receiverId === senderParticipantId) {
    return { sent: 0, skipped: true, reason: 'no_receiver' };
  }

  const receiver = await loadCorporate(
    participantIdType() === 'user'
      ? { 'c.user_id': Number(receiverId) || 0 }
      : { 'c.id': Number(receiverId) || 0 }
  );
  if (!receiver || !receiver.user_id || receiver.status !== 'active') {
    return { sent: 0, skipped: true, reason: 'receiver_not_found' };
  }

  const claim = await database
    .ref(`chatNotifications/${conversationKey}/${messageKey}`)
    .transaction((current) => (current ? undefined : { notifiedAt: Date.now(), by: senderParticipantId }));
  if (!claim.committed) {
    return { sent: 0, skipped: true, reason: 'already_notified' };
  }

  analyticsService.track({
    actorCorporateId: sender.id,
    actorUserId: userId,
    targetCorporateId: receiver.id,
    type: 'enquiry',
    source: 'chat',
    dedupeMinutes: 24 * 60,
  });

  const senderName = sender.company_name || 'New message';
  const senderLogo = resolvePublicUploadUrl(sender.logo_url) || sender.logo_url || '';
  const body = messageBody(message);
  const route =
    `${chatRoute()}?receiverId=${encodeURIComponent(senderParticipantId)}` +
    `&receiverName=${encodeURIComponent(senderName)}` +
    `&logo=${encodeURIComponent(senderLogo)}` +
    `&receiverPhone=${encodeURIComponent(sender.phone || '')}`;

  const result = await pushService.notifyUser({
    userId: receiver.user_id,
    appType: 'corporate',
    title: senderName,
    body,
    channelId: CHAT_CHANNEL_ID,
    threadId: conversationKey,
    data: {
      kind: CHAT_KIND,
      type: 'chat',
      title: senderName,
      body,
      route,
      conversationId: conversationKey,
      messageId: messageKey,
      senderId: senderParticipantId,
      receiverId: participantId(receiver),
    },
  });

  return {
    sent: Number(result.sent || 0),
    skipped: Boolean(result.skipped),
    reason: result.reason || (result.skipped ? 'no_device_token' : null),
  };
}

module.exports = {
  notifyChatMessage,
};
