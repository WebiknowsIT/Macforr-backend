const db = require('../../config/db');
const AppError = require('../errors/AppError');

const OPTIONS = {
  corporate: [
    {
      key: 'chat_messages',
      label: 'Chat messages',
      description: 'When another company sends you a chat message.',
      kinds: ['chat_message'],
    },
    {
      key: 'new_ads_in_category',
      label: 'New ads in my category',
      description: 'When another company starts an ad in your business category.',
      kinds: ['new_reel_in_category'],
    },
    {
      key: 'community_announcements',
      label: 'Community announcements',
      description: 'New posts in communities you belong to.',
      kinds: ['community_announcement'],
    },
    {
      key: 'ad_expiry_reminders',
      label: 'Ad expiry reminders',
      description: 'When your ad has less than 1 day or 1 hour left.',
      kinds: ['reel_expires_1_day', 'reel_expires_1_hour'],
    },
    {
      key: 'security_alerts',
      label: 'Security alerts',
      description: 'When your account signs in on a new device.',
      kinds: ['new_device_login'],
      locked: true,
    },
  ],
  investor: [
    {
      key: 'purchase_updates',
      label: 'Purchase updates',
      description: 'When your unlisted share purchase is approved.',
      kinds: ['unlisted_purchase_approved'],
    },
    {
      key: 'kyc_reminders',
      label: 'KYC reminders',
      description: 'Reminders to complete your KYC.',
      kinds: ['kyc_pending_reminder'],
    },
    {
      key: 'security_alerts',
      label: 'Security alerts',
      description: 'When your account signs in on a new device.',
      kinds: ['new_device_login'],
      locked: true,
    },
  ],
};

function optionsFor(appType) {
  const options = OPTIONS[appType];
  if (!options) {
    throw new AppError('app type must be corporate or investor', 400);
  }
  return options;
}

function parseBoolean(value, field) {
  if (value === true || value === 'true' || value === 1 || value === '1') return true;
  if (value === false || value === 'false' || value === 0 || value === '0') return false;
  throw new AppError(`${field} must be true or false`, 400);
}

async function loadRow(userId) {
  return db('user_notification_settings').where({ user_id: userId }).first();
}

function readDisabled(row) {
  const value = row?.disabled_options;
  return Array.isArray(value) ? value : [];
}

function present(appType, row) {
  const disabled = new Set(readDisabled(row));
  return {
    pushEnabled: row ? Boolean(row.push_enabled) : true,
    options: optionsFor(appType).map((option) => ({
      key: option.key,
      label: option.label,
      description: option.description,
      enabled: option.locked ? true : !disabled.has(option.key),
      locked: Boolean(option.locked),
    })),
  };
}

async function getSettings({ userId, appType }) {
  return present(appType, await loadRow(userId));
}

/**
 * payload: { pushEnabled?: boolean, options?: { [key]: boolean } }
 */
async function updateSettings({ userId, appType, payload = {} }) {
  const options = optionsFor(appType);
  const row = await loadRow(userId);
  const disabled = new Set(readDisabled(row));
  let pushEnabled = row ? Boolean(row.push_enabled) : true;

  const hasPush = payload.pushEnabled !== undefined || payload.push_enabled !== undefined;
  const optionChanges = payload.options;

  if (!hasPush && (optionChanges === undefined || optionChanges === null)) {
    throw new AppError('Send pushEnabled and/or options', 400);
  }

  if (hasPush) {
    pushEnabled = parseBoolean(payload.pushEnabled ?? payload.push_enabled, 'pushEnabled');
  }

  if (optionChanges !== undefined && optionChanges !== null) {
    if (typeof optionChanges !== 'object' || Array.isArray(optionChanges)) {
      throw new AppError('options must be an object like { "kyc_reminders": false }', 400);
    }

    Object.entries(optionChanges).forEach(([key, value]) => {
      const option = options.find((item) => item.key === key);
      if (!option) {
        throw new AppError(`Unknown notification option: ${key}`, 400);
      }
      const enabled = parseBoolean(value, key);
      if (option.locked) {
        if (!enabled) {
          throw new AppError(`${option.label} cannot be turned off`, 400);
        }
        return;
      }
      if (enabled) disabled.delete(key);
      else disabled.add(key);
    });
  }

  const values = {
    push_enabled: pushEnabled,
    disabled_options: JSON.stringify([...disabled]),
    updated_at: db.fn.now(),
  };

  if (row) {
    await db('user_notification_settings').where({ id: row.id }).update(values);
  } else {
    await db('user_notification_settings').insert({
      user_id: userId,
      ...values,
      created_at: db.fn.now(),
    });
  }

  return getSettings({ userId, appType });
}

/**
 * Whether a push of this kind may go to the user. Locked kinds (security) always send.
 */
async function isPushAllowed({ userId, appType, kind }) {
  const options = OPTIONS[appType] || [...OPTIONS.corporate, ...OPTIONS.investor];
  const option = kind ? options.find((item) => item.kinds.includes(kind)) : null;
  if (option?.locked) return true;

  const row = await loadRow(userId);
  if (!row) return true;
  if (!row.push_enabled) return false;
  if (option && readDisabled(row).includes(option.key)) return false;
  return true;
}

module.exports = {
  getSettings,
  updateSettings,
  isPushAllowed,
};
