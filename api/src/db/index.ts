import { neon } from '@neondatabase/serverless';
import { drizzle, type NeonHttpDatabase } from 'drizzle-orm/neon-http';
import * as schema from './schema.js';

export type Database = NeonHttpDatabase<typeof schema>;

let cachedDb: Database | null = null;
let cachedUrl: string | null = null;

export function getDb(databaseUrl = process.env.DATABASE_URL): Database {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL environment variable is not configured.');
  }
  if (!cachedDb || cachedUrl !== databaseUrl) {
    const sql = neon(databaseUrl);
    cachedDb = drizzle(sql, { schema });
    cachedUrl = databaseUrl;
  }
  return cachedDb;
}
