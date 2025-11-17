import 'dotenv/config';
import { Pool } from 'pg';
import { appConfig } from '../../config/app.config';

// Shared PostgreSQL connection pool for application policy storage
// Prefer direct env var so it works even if appConfig was constructed before dotenv ran.
const connectionString = process.env.APP_DB_DSN || appConfig.db?.dsn;

if (!connectionString) {
  console.warn('[DB] APP_DB_DSN is not set. Policy management APIs will fail until it is configured.');
}

export const pgPool = new Pool({
  connectionString,
});

pgPool.on('error', (err: any) => {
  console.error('[DB] Unexpected error on idle client', err);
});

