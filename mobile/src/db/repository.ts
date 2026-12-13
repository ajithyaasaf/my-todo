import { and, desc, eq, isNull, like, sql } from 'drizzle-orm';
import { db, DEFAULT_USER_SETTINGS } from './client';
import {
  activeTimer,
  focusSessions,
  subjects,
  syncMeta,
  tasks,
  userSettings,
  type ActiveTimerRecord,
  type FocusSessionRecord,
  type SubjectRecord,
  type TaskRecord,
  type UserSettingsRecord,
} from './schema';
import { generateUuid } from '../utils/uuid';

export async function listSubjects(): Promise<SubjectRecord[]> {
  return db
    .select()
    .from(subjects)
    .where(isNull(subjects.deletedAt))
    .orderBy(subjects.createdAt);
}

export async function createSubject(input: {
  name: string;
  colorHex: string;
  icon?: string;
}): Promise<SubjectRecord> {
  const now = new Date().toISOString();
  const row = {
    id: generateUuid(),
    userId: 'local-owner',
    name: input.name.trim(),
    colorHex: input.colorHex,
    icon: input.icon ?? 'book-open',
    isDefault: false,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncStatus: 'pending' as const,
  };
  await db.insert(subjects).values(row);
  return row;
}

export async function updateSubject(
  id: string,
  patch: Partial<{ name: string; colorHex: string; icon: string }>
): Promise<void> {
  await db
    .update(subjects)
    .set({
      ...patch,
      updatedAt: new Date().toISOString(),
      syncStatus: 'pending',
    })
    .where(eq(subjects.id, id));
}

export async function deleteSubject(id: string): Promise<void> {
  const now = new Date().toISOString();
  await db
    .update(subjects)
    .set({
      deletedAt: now,
      updatedAt: now,
      syncStatus: 'pending',
    })
    .where(eq(subjects.id, id));
}

export async function listTasks(): Promise<TaskRecord[]> {
  return db
    .select()
    .from(tasks)
    .where(isNull(tasks.deletedAt))
    .orderBy(tasks.isCompleted, desc(tasks.createdAt));
}

export async function createTask(input: {
  subjectId: string;
  title: string;
  notes?: string | null;
  priority: 'low' | 'medium' | 'high';
  dueDate?: string | null;
  estimatedSessions: number;
}): Promise<TaskRecord> {
  const now = new Date().toISOString();
  const row: TaskRecord = {
    id: generateUuid(),
    userId: 'local-owner',
    subjectId: input.subjectId,
    title: input.title.trim(),
    notes: input.notes?.trim() ? input.notes.trim() : null,
    priority: input.priority,
    dueDate: input.dueDate ?? null,
    estimatedSessions: Math.max(1, input.estimatedSessions),
    completedSessions: 0,
    isCompleted: false,
    completedAt: null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncStatus: 'pending',
  };
  await db.insert(tasks).values(row);
  return row;
}

export async function updateTask(
  id: string,
  patch: Partial<{
    subjectId: string;
    title: string;
    notes: string | null;
    priority: 'low' | 'medium' | 'high';
    dueDate: string | null;
    estimatedSessions: number;
    completedSessions: number;
    isCompleted: boolean;
    completedAt: string | null;
  }>
): Promise<void> {
  await db
    .update(tasks)
    .set({
      ...patch,
      updatedAt: new Date().toISOString(),
      syncStatus: 'pending',
    })
    .where(eq(tasks.id, id));
}

export async function deleteTask(id: string): Promise<void> {
  const now = new Date().toISOString();
  await db
    .update(tasks)
    .set({
      deletedAt: now,
      updatedAt: now,
      syncStatus: 'pending',
    })
    .where(eq(tasks.id, id));
}

export async function incrementTaskSessionCount(taskId: string): Promise<void> {
  const now = new Date().toISOString();
  await db
    .update(tasks)
    .set({
      completedSessions: sql`${tasks.completedSessions} + 1`,
      updatedAt: now,
      syncStatus: 'pending',
    })
    .where(eq(tasks.id, taskId));
}

export async function listFocusSessions(): Promise<FocusSessionRecord[]> {
  return db
    .select()
    .from(focusSessions)
    .where(isNull(focusSessions.deletedAt))
    .orderBy(desc(focusSessions.startedAt));
}

export async function createFocusSession(input: {
  id?: string;
  taskId?: string | null;
  subjectId: string;
  mode: 'countdown' | 'stopwatch';
  plannedMinutes: number;
  actualSeconds: number;
  startedAt: number;
  endedAt: number;
  status: 'completed' | 'interrupted';
  note?: string | null;
}): Promise<FocusSessionRecord> {
  const now = new Date().toISOString();
  const row: FocusSessionRecord = {
    id: input.id ?? generateUuid(),
    userId: 'local-owner',
    taskId: input.taskId ?? null,
    subjectId: input.subjectId,
    mode: input.mode,
    plannedMinutes: input.plannedMinutes,
    actualSeconds: Math.max(0, Math.round(input.actualSeconds)),
    startedAt: input.startedAt,
    endedAt: input.endedAt,
    status: input.status,
    note: input.note ?? null,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
    syncStatus: 'pending',
  };
  await db.insert(focusSessions).values(row);
  return row;
}

export async function updateFocusSession(
  id: string,
  patch: Partial<{
    subjectId: string;
    taskId: string | null;
    plannedMinutes: number;
    actualSeconds: number;
    startedAt: number;
    endedAt: number;
    status: 'completed' | 'interrupted';
    note: string | null;
  }>
): Promise<void> {
  await db
    .update(focusSessions)
    .set({
      ...patch,
      updatedAt: new Date().toISOString(),
      syncStatus: 'pending',
    })
    .where(eq(focusSessions.id, id));
}

export async function deleteFocusSession(id: string): Promise<void> {
  const now = new Date().toISOString();
  await db
    .update(focusSessions)
    .set({
      deletedAt: now,
      updatedAt: now,
      syncStatus: 'pending',
    })
    .where(eq(focusSessions.id, id));
}

export async function getUserSettingsRecord(): Promise<UserSettingsRecord> {
  const rows = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.id, 'default'));
  if (rows[0]) return rows[0];
  const now = new Date().toISOString();
  const fallback: UserSettingsRecord = {
    ...DEFAULT_USER_SETTINGS,
    updatedAt: now,
    syncStatus: 'pending',
  };
  await db.insert(userSettings).values(fallback).onConflictDoNothing();
  return fallback;
}

export async function updateUserSettingsRecord(
  patch: Partial<Omit<UserSettingsRecord, 'id' | 'userId' | 'updatedAt' | 'syncStatus'>>
): Promise<UserSettingsRecord> {
  const now = new Date().toISOString();
  await db
    .update(userSettings)
    .set({
      ...patch,
      updatedAt: now,
      syncStatus: 'pending',
    })
    .where(eq(userSettings.id, 'default'));
  return getUserSettingsRecord();
}

export async function getActiveTimerRecord(): Promise<ActiveTimerRecord | null> {
  const rows = await db
    .select()
    .from(activeTimer)
    .where(eq(activeTimer.id, 'current'));
  return rows[0] ?? null;
}

export async function saveActiveTimerRecord(
  record: ActiveTimerRecord
): Promise<void> {
  await db
    .insert(activeTimer)
    .values(record)
    .onConflictDoUpdate({
      target: activeTimer.id,
      set: {
        mode: record.mode,
        subjectId: record.subjectId,
        taskId: record.taskId,
        plannedSeconds: record.plannedSeconds,
        startedAt: record.startedAt,
        targetEndTime: record.targetEndTime,
        pausedAt: record.pausedAt,
        accumulatedPausedMs: record.accumulatedPausedMs,
        notificationId: record.notificationId,
        status: record.status,
      },
    });
}

export async function clearActiveTimerRecord(): Promise<void> {
  await db.delete(activeTimer).where(eq(activeTimer.id, 'current'));
}

export async function getSyncMetadata(): Promise<{
  apiUrl: string;
  apiKey: string;
  lastSyncedAt: string | null;
}> {
  const rows = await db.select().from(syncMeta);
  const map = new Map(rows.map((r) => [r.key, r.value]));
  return {
    apiUrl: map.get('api_url') ?? process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001',
    apiKey: map.get('api_key') ?? process.env.EXPO_PUBLIC_SYNC_API_KEY ?? '',
    lastSyncedAt: map.get('last_synced_at') ?? null,
  };
}

export async function setSyncMetaValue(key: string, value: string): Promise<void> {
  await db
    .insert(syncMeta)
    .values({ key, value })
    .onConflictDoUpdate({
      target: syncMeta.key,
      set: { value },
    });
}

export async function getPendingSyncCounts() {
  const [subjRows, taskRows, sessRows, settingRows] = await Promise.all([
    db.select().from(subjects).where(eq(subjects.syncStatus, 'pending')),
    db.select().from(tasks).where(eq(tasks.syncStatus, 'pending')),
    db.select().from(focusSessions).where(eq(focusSessions.syncStatus, 'pending')),
    db.select().from(userSettings).where(eq(userSettings.syncStatus, 'pending')),
  ]);
  return {
    subjects: subjRows,
    tasks: taskRows,
    focusSessions: sessRows,
    userSettings: settingRows,
    totalCount:
      subjRows.length + taskRows.length + sessRows.length + settingRows.length,
  };
}

export async function markRecordsSynced(ids: {
  subjects: string[];
  tasks: string[];
  focus_sessions: string[];
  user_settings: string[];
}): Promise<void> {
  for (const id of ids.subjects) {
    await db
      .update(subjects)
      .set({ syncStatus: 'synced' })
      .where(eq(subjects.id, id));
  }
  for (const id of ids.tasks) {
    await db
      .update(tasks)
      .set({ syncStatus: 'synced' })
      .where(eq(tasks.id, id));
  }
  for (const id of ids.focus_sessions) {
    await db
      .update(focusSessions)
      .set({ syncStatus: 'synced' })
      .where(eq(focusSessions.id, id));
  }
  for (const id of ids.user_settings) {
    await db
      .update(userSettings)
      .set({ syncStatus: 'synced' })
      .where(eq(userSettings.id, id));
  }
}

export async function seedSample90DayData(): Promise<void> {
  const existingSample = await db
    .select({ id: focusSessions.id })
    .from(focusSessions)
    .where(like(focusSessions.id, 'sample-%'));

  if (existingSample.length > 0) {
    await clearSampleData();
  }

  const allSubj = await listSubjects();
  if (allSubj.length === 0) return;

  const now = new Date();
  const nowIso = now.toISOString();

  // Create 3 sample tasks
  const sampleTasks: TaskRecord[] = [
    {
      id: `sample-task-1`,
      userId: 'local-owner',
      subjectId: allSubj[1]?.id ?? allSubj[0]!.id,
      title: 'Implement Local SQLite Schema',
      notes: 'Verify Drizzle migrations and offline persistence',
      priority: 'high',
      dueDate: nowIso.slice(0, 10),
      estimatedSessions: 4,
      completedSessions: 3,
      isCompleted: false,
      completedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      deletedAt: null,
      // Keep sample utility records strictly local so they never pollute cloud sync
      syncStatus: 'synced',
    },
    {
      id: `sample-task-2`,
      userId: 'local-owner',
      subjectId: allSubj[0]!.id,
      title: 'Algorithms & Data Structures Review',
      notes: 'Dynamic programming + graph traversals',
      priority: 'medium',
      dueDate: nowIso.slice(0, 10),
      estimatedSessions: 3,
      completedSessions: 3,
      isCompleted: true,
      completedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso,
      deletedAt: null,
      syncStatus: 'synced',
    },
    {
      id: `sample-task-3`,
      userId: 'local-owner',
      subjectId: allSubj[2]?.id ?? allSubj[0]!.id,
      title: 'Read System Architecture Ch. 4',
      notes: 'Distributed consensus & replication notes',
      priority: 'low',
      dueDate: new Date(now.getTime() + 2 * 86_400_000).toISOString().slice(0, 10),
      estimatedSessions: 2,
      completedSessions: 1,
      isCompleted: false,
      completedAt: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      deletedAt: null,
      syncStatus: 'synced',
    },
  ];

  for (const t of sampleTasks) {
    await db.insert(tasks).values(t).onConflictDoNothing();
  }

  // Generate 90 days of realistic sessions (preserving an active recent streak)
  const sessionsBatch: FocusSessionRecord[] = [];
  for (let daysAgo = 89; daysAgo >= 0; daysAgo--) {
    // Occasional rest day on older days, but keep last 12 days continuous streak
    if (daysAgo > 12 && (daysAgo % 7 === 0 || daysAgo % 11 === 0)) {
      continue;
    }

    const dayDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - daysAgo
    );
    const sessionsToday = daysAgo < 7 ? 3 : (daysAgo % 3) + 1;

    for (let j = 0; j < sessionsToday; j++) {
      const subj = allSubj[(daysAgo + j) % allSubj.length]!;
      const startHour = 9 + j * 4;
      const startDate = new Date(
        dayDate.getFullYear(),
        dayDate.getMonth(),
        dayDate.getDate(),
        startHour,
        15,
        0,
        0
      );
      // Avoid creating future sessions today
      if (startDate.getTime() > now.getTime()) continue;

      const plannedMin = [25, 45, 50, 60][(daysAgo + j) % 4]!;
      const actualSeconds = plannedMin * 60;
      const startedAt = startDate.getTime();
      const endedAt = startedAt + actualSeconds * 1000;

      sessionsBatch.push({
        id: `sample-sess-${daysAgo}-${j}`,
        userId: 'local-owner',
        taskId: j === 0 && daysAgo === 0 ? 'sample-task-1' : null,
        subjectId: subj.id,
        mode: j % 3 === 2 ? 'stopwatch' : 'countdown',
        plannedMinutes: plannedMin,
        actualSeconds,
        startedAt,
        endedAt,
        status: 'completed',
        note: '[sample-data]',
        createdAt: new Date(endedAt).toISOString(),
        updatedAt: new Date(endedAt).toISOString(),
        deletedAt: null,
        syncStatus: 'synced',
      });
    }
  }

  if (sessionsBatch.length > 0) {
    for (let i = 0; i < sessionsBatch.length; i += 50) {
      await db
        .insert(focusSessions)
        .values(sessionsBatch.slice(i, i + 50))
        .onConflictDoNothing();
    }
  }
}

export async function clearSampleData(): Promise<void> {
  await db
    .delete(focusSessions)
    .where(and(like(focusSessions.id, 'sample-%')));
  await db.delete(tasks).where(and(like(tasks.id, 'sample-%')));
}
