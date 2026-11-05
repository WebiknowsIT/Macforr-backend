require('dotenv').config();

const db = require('./config/db');
const app = require('./app');

const PORT = Number(process.env.PORT || 5000);

async function runMigrations() {
  if (process.env.RUN_MIGRATIONS === 'false') {
    console.log('Migrations skipped (RUN_MIGRATIONS=false)');
    return;
  }

  const [batch, log] = await db.migrate.latest();

  if (log.length) {
    console.log(`Migrations applied (batch ${batch}): ${log.join(', ')}`);
  } else {
    console.log('Migrations: already up to date');
  }
}

async function start() {
  try {
    await runMigrations();
  } catch (err) {
    console.error('Migration failed:', err.message);
    process.exit(1);
  }

  const server = app.listen(PORT, () => {
    const { logAuthDevBypassWarning } = require('./shared/utils/authDevBypass');
    const { logSurepassMockWarning } = require('./shared/services/surepass.service');
    const { logSafeGoldMockWarning } = require('./shared/integrations/safegold/safegold.client');
    const { logFirebaseWarning } = require('./shared/integrations/firebase/firebase.client');
    const {
      startNotificationDispatchScheduler,
    } = require('./modules/corporate/services/notificationDispatch.scheduler');
    logAuthDevBypassWarning();
    logSurepassMockWarning();
    logSafeGoldMockWarning();
    logFirebaseWarning();
    startNotificationDispatchScheduler();
    require('./modules/admin/services/corporateImportService')
      .resumeInterruptedImports()
      .catch((error) => console.error('Corporate import resume failed:', error.message));
    console.log(`Server running on port ${PORT}`);
  });

  server.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.error(
        `Port ${PORT} is already in use. Stop the other Node process, then run "npm start" again.`
      );
      process.exit(1);
    }

    console.error('Server failed to start:', err.message);
    process.exit(1);
  });
}

start();
