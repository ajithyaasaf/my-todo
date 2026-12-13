import { drizzle } from 'drizzle-orm/expo-sqlite';
import { openDatabaseSync } from 'expo-sqlite';
import { count, eq } from 'drizzle-orm';
import * as schema from './schema';

export const expoDb = openDatabaseSync('focusflow.db');

try {
  expoDb.execSync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
} catch {
  // Ignore on environments where PRAGMA is unsupported
}

export const db = drizzle(expoDb, { schema });

export const DEFAULT_SUBJECTS = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    userId: 'local-owner',
    name: 'Core Study',
    colorHex: '#4F46E5',
    icon: 'book-open',
    isDefault: true,
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    userId: 'local-owner',
    name: 'Coding',
    colorHex: '#0EA5E9',
    icon: 'code',
    isDefault: true,
  },
  {
    id: '00000000-0000-4000-8000-000000000003',
    userId: 'local-owner',
    name: 'Reading',
    colorHex: '#10B981',
    icon: 'book',
    isDefault: true,
  },
  {
    id: '00000000-0000-4000-8000-000000000004',
    userId: 'local-owner',
    name: 'Revision',
    colorHex: '#F59E0B',
    icon: 'layers',
    isDefault: true,
  },
] as const;

export const DEFAULT_USER_SETTINGS = {
  id: 'default',
  userId: 'local-owner',
  defaultFocusMin: 25,
  shortBreakMin: 5,
  longBreakMin: 15,
  dailyGoalMin: 120,
  autoStartBreak: false,
  themeMode: 'light' as const,
  soundKey: 'bell',
  customNotifTitle: 'Focus Session Complete!',
  customNotifBody: 'Great work! Time to take a short break.',
  vibrationEnabled: true,
};

export const DEFAULT_SEED_EPOCH = '1970-01-01T00:00:00.000Z';

export async function bootstrapLocalDatabase(): Promise<void> {
  const subjectCountRows = await db.select({ value: count() }).from(schema.subjects);
  const subjectCount = subjectCountRows[0]?.value ?? 0;

  if (subjectCount === 0) {
    await db
      .insert(schema.subjects)
      .values(
        DEFAULT_SUBJECTS.map((subj) => ({
          ...subj,
          createdAt: DEFAULT_SEED_EPOCH,
          updatedAt: DEFAULT_SEED_EPOCH,
          deletedAt: null,
          syncStatus: 'pending' as const,
        }))
      )
      .onConflictDoNothing();
  }

  const existingSettings = await db
    .select()
    .from(schema.userSettings)
    .where(eq(schema.userSettings.id, 'default'));

  if (existingSettings.length === 0) {
    await db
      .insert(schema.userSettings)
      .values({
        ...DEFAULT_USER_SETTINGS,
        updatedAt: DEFAULT_SEED_EPOCH,
        syncStatus: 'pending',
      })
      .onConflictDoNothing();
  }

  const envApiUrl = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001';
  const envApiKey = process.env.EXPO_PUBLIC_SYNC_API_KEY ?? '';

  const existingMeta = await db.select().from(schema.syncMeta);
  const metaMap = new Map(existingMeta.map((row) => [row.key, row.value]));

  if (!metaMap.has('api_url')) {
    await db
      .insert(schema.syncMeta)
      .values({ key: 'api_url', value: envApiUrl })
      .onConflictDoNothing();
  }
  if (!metaMap.has('api_key')) {
    await db
      .insert(schema.syncMeta)
      .values({ key: 'api_key', value: envApiKey })
      .onConflictDoNothing();
  }
}
