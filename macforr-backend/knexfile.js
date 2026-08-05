require('dotenv').config();

// Prefer IPv4 — `localhost` can hang on Windows when IPv6 (::1) is tried first.
const dbHost =
  process.env.DB_HOST === 'localhost' ? '127.0.0.1' : process.env.DB_HOST;

const shared = {
  client: 'pg',
  connection: {
    host: dbHost,
    port: process.env.DB_PORT,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,
    connectionTimeoutMillis: 10000,
  },
  acquireConnectionTimeout: 10000,
  pool: {
    min: 0,
    max: 10,
  },
  migrations: {
    directory: './database/migrations',
  },
  seeds: {
    directory: './database/seeder',
  },
};

module.exports = {
  development: shared,
  production: shared,
  staging: shared,
};

