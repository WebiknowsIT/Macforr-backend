const db = require('../../config/db');
const AppError = require('../errors/AppError');

const APPS = ['corporate', 'investor'];
const VERSION_PATTERN = /^\d+(\.\d+){0,3}$/;

function assertApp(app) {
  const value = String(app || '').trim().toLowerCase();
  if (!APPS.includes(value)) {
    throw new AppError('app must be corporate or investor', 400);
  }
  return value;
}

function parseVersion(value, field) {
  const text = String(value || '').trim();
  if (!VERSION_PATTERN.test(text)) {
    throw new AppError(`${field} must look like 1.2.0`, 400);
  }
  return text;
}

/** -1 when a < b, 0 when equal, 1 when a > b (1.10.0 > 1.9.0). */
function compareVersions(a, b) {
  const left = String(a).split('.').map(Number);
  const right = String(b).split('.').map(Number);
  const length = Math.max(left.length, right.length);
  for (let i = 0; i < length; i += 1) {
    const diff = (left[i] || 0) - (right[i] || 0);
    if (diff !== 0) return diff > 0 ? 1 : -1;
  }
  return 0;
}

function present(row, currentVersion) {
  const base = {
    latestVersion: row.latest_version,
    minimumVersion: row.minimum_version,
    forceUpdate: Boolean(row.force_update),
    androidUrl: row.android_url || null,
    iosUrl: row.ios_url || null,
    releaseNotes: row.release_notes || null,
  };

  if (!currentVersion || !VERSION_PATTERN.test(String(currentVersion).trim())) {
    return base;
  }

  const current = String(currentVersion).trim();
  const belowMinimum = compareVersions(current, row.minimum_version) < 0;
  return {
    ...base,
    currentVersion: current,
    updateAvailable: compareVersions(current, row.latest_version) < 0,
    forceUpdate: base.forceUpdate || belowMinimum,
  };
}

async function loadRow(app) {
  const row = await db('app_versions').where({ app }).first();
  if (!row) {
    throw new AppError('App version is not configured', 404);
  }
  return row;
}

async function getAppVersion({ app, currentVersion }) {
  const name = assertApp(app);
  return present(await loadRow(name), currentVersion);
}

async function listAppVersions() {
  const rows = await db('app_versions').whereIn('app', APPS).orderBy('app');
  return rows.map((row) => ({ app: row.app, ...present(row), updatedAt: row.updated_at }));
}

async function updateAppVersion({ app, payload = {} }) {
  const name = assertApp(app);
  const row = await loadRow(name);
  const updates = {};

  if (payload.latestVersion !== undefined) {
    updates.latest_version = parseVersion(payload.latestVersion, 'latestVersion');
  }
  if (payload.minimumVersion !== undefined) {
    updates.minimum_version = parseVersion(payload.minimumVersion, 'minimumVersion');
  }
  if (payload.forceUpdate !== undefined) {
    updates.force_update = payload.forceUpdate === true || payload.forceUpdate === 'true';
  }
  if (payload.androidUrl !== undefined) {
    updates.android_url = payload.androidUrl ? String(payload.androidUrl).trim().slice(0, 500) : null;
  }
  if (payload.iosUrl !== undefined) {
    updates.ios_url = payload.iosUrl ? String(payload.iosUrl).trim().slice(0, 500) : null;
  }
  if (payload.releaseNotes !== undefined) {
    updates.release_notes = payload.releaseNotes ? String(payload.releaseNotes).trim() : null;
  }

  if (!Object.keys(updates).length) {
    throw new AppError('Send at least one field to update', 400);
  }

  const latest = updates.latest_version || row.latest_version;
  const minimum = updates.minimum_version || row.minimum_version;
  if (compareVersions(minimum, latest) > 0) {
    throw new AppError('minimumVersion cannot be higher than latestVersion', 400);
  }

  const [updated] = await db('app_versions')
    .where({ id: row.id })
    .update({ ...updates, updated_at: db.fn.now() })
    .returning('*');

  return { app: name, ...present(updated), updatedAt: updated.updated_at };
}

module.exports = {
  compareVersions,
  getAppVersion,
  listAppVersions,
  updateAppVersion,
};
