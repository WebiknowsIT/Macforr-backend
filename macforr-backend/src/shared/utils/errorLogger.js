const fs = require('fs');
const path = require('path');

const logsDir = path.join(process.cwd(), 'logs');
const defaultErrorLogFile = path.join(logsDir, 'error.log');

function ensureLogFile(filePath) {
  if (!fs.existsSync(logsDir)) {
    fs.mkdirSync(logsDir, { recursive: true });
  }

  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, '', 'utf8');
  }
}

function resolveErrorLogFile(context = {}) {
  const url = String(context.url || '').toLowerCase();

  if (url.startsWith('/api/admin')) {
    return path.join(logsDir, 'admin-error.log');
  }

  if (url.startsWith('/api/corporate')) {
    return path.join(logsDir, 'corporate-error.log');
  }

  if (url.startsWith('/api/investor')) {
    return path.join(logsDir, 'investor-error.log');
  }

  return defaultErrorLogFile;
}

function logError(error, context = {}) {
  const logFile = resolveErrorLogFile(context);
  ensureLogFile(logFile);

  const statusCode = context.statusCode || error.statusCode || 500;
  const payload = {
    timestamp: new Date().toISOString(),
    channel: path.basename(logFile, '.log'),
    level: statusCode >= 500 ? 'error' : 'warn',
    statusCode,
    error: {
      name: error.name || 'Error',
      message: error.message || 'Unknown error',
      code: error.code || null,
      isOperational: Boolean(error.isOperational),
      stack: statusCode >= 500 ? error.stack || null : null,
    },
    request: {
      id: context.requestId || null,
      method: context.method || null,
      url: context.url || null,
      ip: context.ip || null,
      userAgent: context.userAgent || null,
      headers: context.headers || {},
      params: context.params || {},
      query: context.query || {},
      body: context.body || {},
    },
    user: context.user || null,
  };

  fs.appendFileSync(logFile, `${JSON.stringify(payload)}\n`, 'utf8');
}

module.exports = {
  defaultErrorLogFile,
  logError,
  resolveErrorLogFile,
};
