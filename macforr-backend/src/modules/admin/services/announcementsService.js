const { AppError, createAuditLog, db } = require('./shared');

const ANNOUNCEMENT_STATUSES = ['draft', 'scheduled', 'active'];

async function listAnnouncements({ query }) {
  const page = Math.max(Number(query.page || 1), 1);
  const limit = Math.max(Number(query.limit || 10), 1);
  const search = String(query.search || '').trim().toLowerCase();
  const status = String(query.status || '').trim();
  const category = String(query.category || '').trim();
  const audience = String(query.audience || '').trim();
  const offset = (page - 1) * limit;

  let baseQuery = db('manage_announcements as ma')
    .leftJoin('users as u1', 'u1.id', 'ma.created_by')
    .leftJoin('users as u2', 'u2.id', 'ma.updated_by')
    .whereNull('ma.deleted_at');

  if (search) {
    baseQuery = baseQuery.andWhere(function () {
      this.whereRaw('LOWER(ma.title) like ?', [`%${search}%`])
        .orWhereRaw('LOWER(ma.message) like ?', [`%${search}%`]);
    });
  }

  if (status) {
    if (!ANNOUNCEMENT_STATUSES.includes(status)) {
      throw new AppError('Invalid status filter', 400);
    }
    baseQuery = baseQuery.andWhere('ma.status', status);
  }

  if (category) {
    baseQuery = baseQuery.andWhere('ma.category', category);
  }

  if (audience) {
    baseQuery = baseQuery.andWhere('ma.audience', audience);
  }

  const totalResult = await baseQuery.clone().count('* as count').first();

  const rows = await baseQuery
    .clone()
    .select(
      'ma.id',
      'ma.title',
      'ma.message',
      'ma.category',
      'ma.audience',
      'ma.status',
      'ma.created_by',
      'u1.name as creator_name',
      'ma.updated_by',
      'u2.name as updater_name',
      'ma.created_at',
      'ma.updated_at'
    )
    .orderBy('ma.id', 'desc')
    .limit(limit)
    .offset(offset);

  return {
    statuses: ANNOUNCEMENT_STATUSES,
    items: rows.map((row) => ({
      id: row.id,
      title: row.title,
      message: row.message,
      category: row.category,
      audience: row.audience,
      status: row.status,
      createdBy: row.created_by,
      creatorName: row.creator_name,
      updatedBy: row.updated_by,
      updaterName: row.updater_name,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    })),
    pagination: {
      page,
      limit,
      total: Number(totalResult.count || 0),
    },
  };
}

async function getAnnouncementById(announcementId) {
  const row = await db('manage_announcements as ma')
    .leftJoin('users as u1', 'u1.id', 'ma.created_by')
    .leftJoin('users as u2', 'u2.id', 'ma.updated_by')
    .select(
      'ma.id',
      'ma.title',
      'ma.message',
      'ma.category',
      'ma.audience',
      'ma.status',
      'ma.created_by',
      'u1.name as creator_name',
      'ma.updated_by',
      'u2.name as updater_name',
      'ma.created_at',
      'ma.updated_at'
    )
    .where('ma.id', announcementId)
    .whereNull('ma.deleted_at')
    .first();

  if (!row) {
    throw new AppError('Announcement not found', 404);
  }

  return {
    id: row.id,
    title: row.title,
    message: row.message,
    category: row.category,
    audience: row.audience,
    status: row.status,
    createdBy: row.created_by,
    creatorName: row.creator_name,
    updatedBy: row.updated_by,
    updaterName: row.updater_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

// const axios = require('axios');
// const corporateExpoTokens = [
//   'ExponentPushToken[Nu0gaAHvKEM19alRwSwNnS]',
//   // 'ExponentPushToken[l4TRlYOT19_cEkh3DghyzC]',
//   // 'ExponentPushToken[dnHvCrDKZI2jTbM5ifCZzn]',
// ];

// const investorExpoTokens = [
//   'ExponentPushToken[l4TRlYOT19_cEkh3DghyzC]',
//   // 'ExponentPushToken[2LPcVHLBD8o8dT7-TsxRQ3]',
// ];

// async function addAnnouncement({ payload, actor, context }) {
//   const title = String(payload.title || '').trim();
//   if (!title) {
//     throw new AppError('title is required', 400);
//   }

//   const status = payload.status || 'draft';
//   if (!ANNOUNCEMENT_STATUSES.includes(status)) {
//     throw new AppError('status must be draft, scheduled, or active', 400);
//   }

//   const audience = String(payload.audience || '')
//     .trim()
//     .toLowerCase();

//   if (!['corporate', 'investor', 'both'].includes(audience)) {
//     throw new AppError(
//       'audience must be corporate, investor, or both',
//       400
//     );
//   }

//   const [announcement] = await db('manage_announcements')
//     .insert({
//       title,
//       message: payload.message ? String(payload.message).trim() : null,
//       category: payload.category ? String(payload.category).trim() : null,
//       audience: payload.audience ? String(payload.audience).trim() : null,
//       status,
//       created_by: actor.id,
//       updated_by: actor.id,
//     })
//     .returning(['id']);

//   // Get tokens based on audience
//     let expoTokens = [];

//     if (audience === 'corporate') {
//       expoTokens = corporateExpoTokens;
//     }

//     if (audience === 'investor') {
//       expoTokens = investorExpoTokens;
//     }

//     if (audience === 'both') {
//       expoTokens = [
//         ...corporateExpoTokens,
//         ...investorExpoTokens,
//       ];
//     }

//     console.log('Audience:', audience);
//     console.log('Expo Tokens:', expoTokens);

//     // Send notification
//     if (expoTokens.length > 0) {
//       try {
//         await sendAnnouncementNotification({
//           tokens: expoTokens,
//           title,
//           message: payload.message || '',
//           announcementId: announcement.id,
//         });
//       } catch (error) {
//         console.error('Expo notification error:', error);
//         console.error('Expo error message:', error.message);
//         console.error('Expo error stack:', error.stack);

//         throw error;
//       }
//     }


//   await createAuditLog({
//     userId: actor.id,
//     userRole: actor.role,
//     module: 'admin',
//     action: 'create',
//     status: 'success',
//     referenceId: announcement.id,
//     referenceType: 'announcement',
//     newData: { title, status },
//     meta: { stage: 'announcement_create' },
//     ipAddress: context.ipAddress,
//     userAgent: context.userAgent,
//   });

//   return getAnnouncementById(announcement.id);
// }


const axios = require('axios');

const corporateExpoTokens = [
  'ExponentPushToken[Nu0gaAHvKEM19alRwSwNnS]',
  // 'ExponentPushToken[l4TRlYOT19_cEkh3DghyzC]',
  'ExponentPushToken[dnHvCrDKZI2jTbM5ifCZzn]',
  'ExponentPushToken[2LPcVHLBD8o8dT7-TsxRQ3]',
];

const investorExpoTokens = [
  'ExponentPushToken[l4TRlYOT19_cEkh3DghyzC]',
  // 'ExponentPushToken[2LPcVHLBD8o8dT7-TsxRQ3]',
];

/**
 * Send announcement push notification using Expo
 */
async function sendAnnouncementNotification({
  tokens,
  title,
  message,
  announcementId,
}) {
  if (!tokens || tokens.length === 0) {
    console.log('No Expo tokens found');
    return null;
  }

  const messages = tokens.map((token) => ({
    to: token,
    sound: 'default',
    title,
    body: message,
    data: {
      type: 'announcement',
      announcementId,
    },
  }));

  console.log('Sending Expo messages:', messages);

  try {
    const response = await axios.post(
      'https://exp.host/--/api/v2/push/send',
      messages,
      {
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
      }
    );

    console.log('Expo API response:', response.data);

    return response.data;
  } catch (error) {
    console.error(
      'Expo API Error:',
      error.response?.data || error.message
    );

    throw error;
  }
}

async function addAnnouncement({ payload, actor, context }) {
  const title = String(payload.title || '').trim();

  if (!title) {
    throw new AppError('title is required', 400);
  }

  const status = payload.status || 'draft';

  if (!ANNOUNCEMENT_STATUSES.includes(status)) {
    throw new AppError(
      'status must be draft, scheduled, or active',
      400
    );
  }

  const audience = String(payload.audience || '')
    .trim()
    .toLowerCase();

  if (!['corporate', 'investor', 'both'].includes(audience)) {
    throw new AppError(
      'audience must be corporate, investor, or both',
      400
    );
  }

  // Create announcement
  const [announcement] = await db('manage_announcements')
    .insert({
      title,

      message: payload.message
        ? String(payload.message).trim()
        : null,

      category: payload.category
        ? String(payload.category).trim()
        : null,

      // Use normalized audience
      audience,

      status,
      created_by: actor.id,
      updated_by: actor.id,
    })
    .returning(['id']);

  // -----------------------------------------
  // Get Expo tokens according to audience
  // -----------------------------------------

  let expoTokens = [];

  if (audience === 'corporate') {
    expoTokens = [...corporateExpoTokens];
  } else if (audience === 'investor') {
    expoTokens = [...investorExpoTokens];
  } else if (audience === 'both') {
    expoTokens = [
      ...corporateExpoTokens,
      ...investorExpoTokens,
    ];
  }

  // Remove duplicate tokens
  expoTokens = [...new Set(expoTokens)];

  console.log('Audience:', audience);
  console.log('Expo Tokens:', expoTokens);

  // -----------------------------------------
  // Send Push Notification
  // -----------------------------------------

  let notificationResult = null;

  if (expoTokens.length > 0) {
    try {
      notificationResult = await sendAnnouncementNotification({
        tokens: expoTokens,
        title,
        message: payload.message || '',
        announcementId: announcement.id,
      });

      console.log(
        '========== EXPO RESPONSE =========='
      );

      console.log(
        JSON.stringify(notificationResult, null, 2)
      );

      console.log(
        '==================================='
      );
    } catch (error) {
      console.error(
        'Expo notification error:',
        error.response?.data || error.message
      );

      throw error;
    }
  }
  // -----------------------------------------
  // Audit Log
  // -----------------------------------------

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'create',
    status: 'success',
    referenceId: announcement.id,
    referenceType: 'announcement',

    newData: {
      title,
      status,
      audience,
    },

    meta: {
      stage: 'announcement_create',
      notificationRecipients: expoTokens.length,
    },

    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getAnnouncementById(announcement.id);
}



async function updateAnnouncement({ announcementId, payload, actor, context }) {
  await getAnnouncementById(announcementId);

  const updates = {
    updated_by: actor.id,
    updated_at: db.fn.now(),
  };

  if (payload.title !== undefined) {
    const title = String(payload.title).trim();
    if (!title) throw new AppError('title cannot be empty', 400);
    updates.title = title;
  }

  if (payload.message !== undefined) {
    updates.message = payload.message ? String(payload.message).trim() : null;
  }

  if (payload.category !== undefined) {
    updates.category = payload.category ? String(payload.category).trim() : null;
  }

  if (payload.audience !== undefined) {
    updates.audience = payload.audience ? String(payload.audience).trim() : null;
  }

  if (payload.status !== undefined) {
    if (!ANNOUNCEMENT_STATUSES.includes(payload.status)) {
      throw new AppError('status must be draft, scheduled, or active', 400);
    }
    updates.status = payload.status;
  }

  await db('manage_announcements').where({ id: announcementId }).update(updates);

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'update',
    status: 'success',
    referenceId: announcementId,
    referenceType: 'announcement',
    newData: updates,
    meta: { stage: 'announcement_update' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });

  return getAnnouncementById(announcementId);
}

async function deleteAnnouncement({ announcementId, actor, context }) {
  await getAnnouncementById(announcementId);

  await db('manage_announcements').where({ id: announcementId }).update({
    deleted_at: db.fn.now(),
    updated_by: actor.id,
    updated_at: db.fn.now(),
  });

  await createAuditLog({
    userId: actor.id,
    userRole: actor.role,
    module: 'admin',
    action: 'delete',
    status: 'success',
    referenceId: announcementId,
    referenceType: 'announcement',
    meta: { stage: 'announcement_delete' },
    ipAddress: context.ipAddress,
    userAgent: context.userAgent,
  });
}

module.exports = {
  ANNOUNCEMENT_STATUSES,
  addAnnouncement,
  deleteAnnouncement,
  getAnnouncementById,
  listAnnouncements,
  updateAnnouncement,
};