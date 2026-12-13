import { and, eq, gt, sql } from 'drizzle-orm';
import type { Database } from '../db/index.js';
import {
  focusSessions,
  subjects,
  tasks,
  userSettings,
  type FocusSessionRow,
  type SubjectRow,
  type TaskRow,
  type UserSettingsRow,
} from '../db/schema.js';
import type {
  SyncFocusSessionInput,
  SyncPushPayload,
  SyncSubjectInput,
  SyncTaskInput,
  SyncUserSettingsInput,
} from '../validation/sync.js';

function toDate(value: string | number): Date {
  if (typeof value === 'number') return new Date(value);
  return new Date(value);
}

function toNullableDate(value: string | null | undefined): Date | null {
  return value ? new Date(value) : null;
}

function serializeSubject(row: SubjectRow) {
  return {
    id: row.id,
    user_id: row.userId,
    name: row.name,
    color_hex: row.colorHex,
    icon: row.icon,
    is_default: row.isDefault,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
    deleted_at: row.deletedAt ? row.deletedAt.toISOString() : null,
  };
}

function serializeTask(row: TaskRow) {
  return {
    id: row.id,
    user_id: row.userId,
    subject_id: row.subjectId,
    title: row.title,
    notes: row.notes,
    priority: row.priority,
    due_date: row.dueDate,
    estimated_sessions: row.estimatedSessions,
    completed_sessions: row.completedSessions,
    is_completed: row.isCompleted,
    completed_at: row.completedAt ? row.completedAt.toISOString() : null,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
    deleted_at: row.deletedAt ? row.deletedAt.toISOString() : null,
  };
}

function serializeFocusSession(row: FocusSessionRow) {
  return {
    id: row.id,
    user_id: row.userId,
    task_id: row.taskId,
    subject_id: row.subjectId,
    mode: row.mode,
    planned_minutes: row.plannedMinutes,
    actual_seconds: row.actualSeconds,
    started_at: row.startedAt.getTime(),
    ended_at: row.endedAt.getTime(),
    status: row.status,
    note: row.note,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
    deleted_at: row.deletedAt ? row.deletedAt.toISOString() : null,
  };
}

function serializeUserSettings(row: UserSettingsRow) {
  return {
    id: row.id,
    user_id: row.userId,
    default_focus_min: row.defaultFocusMin,
    short_break_min: row.shortBreakMin,
    long_break_min: row.longBreakMin,
    daily_goal_min: row.dailyGoalMin,
    auto_start_break: row.autoStartBreak,
    theme_mode: row.themeMode,
    sound_key: row.soundKey,
    custom_notif_title: row.customNotifTitle,
    custom_notif_body: row.customNotifBody,
    vibration_enabled: row.vibrationEnabled,
    updated_at: row.updatedAt.toISOString(),
  };
}

function chunkArray<T>(items: T[], size = 100): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

async function upsertSubjects(db: Database, rows: SyncSubjectInput[]): Promise<string[]> {
  for (const batch of chunkArray(rows)) {
    await db
      .insert(subjects)
      .values(
        batch.map((item) => ({
          id: item.id,
          userId: item.user_id,
          name: item.name,
          colorHex: item.color_hex,
          icon: item.icon,
          isDefault: item.is_default,
          createdAt: new Date(item.created_at),
          updatedAt: new Date(item.updated_at),
          deletedAt: toNullableDate(item.deleted_at),
        }))
      )
      .onConflictDoUpdate({
        target: subjects.id,
        set: {
          userId: sql`excluded.user_id`,
          name: sql`excluded.name`,
          colorHex: sql`excluded.color_hex`,
          icon: sql`excluded.icon`,
          isDefault: sql`excluded.is_default`,
          updatedAt: sql`excluded.updated_at`,
          deletedAt: sql`excluded.deleted_at`,
        },
        setWhere: sql`excluded.updated_at >= ${subjects.updatedAt}`,
      });
  }
  return rows.map((r) => r.id);
}

async function upsertTasks(db: Database, rows: SyncTaskInput[]): Promise<string[]> {
  for (const batch of chunkArray(rows)) {
    await db
      .insert(tasks)
      .values(
        batch.map((item) => ({
          id: item.id,
          userId: item.user_id,
          subjectId: item.subject_id,
          title: item.title,
          notes: item.notes,
          priority: item.priority,
          dueDate: item.due_date,
          estimatedSessions: item.estimated_sessions,
          completedSessions: item.completed_sessions,
          isCompleted: item.is_completed,
          completedAt: toNullableDate(item.completed_at),
          createdAt: new Date(item.created_at),
          updatedAt: new Date(item.updated_at),
          deletedAt: toNullableDate(item.deleted_at),
        }))
      )
      .onConflictDoUpdate({
        target: tasks.id,
        set: {
          userId: sql`excluded.user_id`,
          subjectId: sql`excluded.subject_id`,
          title: sql`excluded.title`,
          notes: sql`excluded.notes`,
          priority: sql`excluded.priority`,
          dueDate: sql`excluded.due_date`,
          estimatedSessions: sql`excluded.estimated_sessions`,
          completedSessions: sql`excluded.completed_sessions`,
          isCompleted: sql`excluded.is_completed`,
          completedAt: sql`excluded.completed_at`,
          updatedAt: sql`excluded.updated_at`,
          deletedAt: sql`excluded.deleted_at`,
        },
        setWhere: sql`excluded.updated_at >= ${tasks.updatedAt}`,
      });
  }
  return rows.map((r) => r.id);
}

async function upsertFocusSessions(
  db: Database,
  rows: SyncFocusSessionInput[]
): Promise<string[]> {
  for (const batch of chunkArray(rows)) {
    await db
      .insert(focusSessions)
      .values(
        batch.map((item) => ({
          id: item.id,
          userId: item.user_id,
          taskId: item.task_id,
          subjectId: item.subject_id,
          mode: item.mode,
          plannedMinutes: item.planned_minutes,
          actualSeconds: item.actual_seconds,
          startedAt: toDate(item.started_at),
          endedAt: toDate(item.ended_at),
          status: item.status,
          note: item.note,
          createdAt: new Date(item.created_at),
          updatedAt: new Date(item.updated_at),
          deletedAt: toNullableDate(item.deleted_at),
        }))
      )
      .onConflictDoUpdate({
        target: focusSessions.id,
        set: {
          userId: sql`excluded.user_id`,
          taskId: sql`excluded.task_id`,
          subjectId: sql`excluded.subject_id`,
          mode: sql`excluded.mode`,
          plannedMinutes: sql`excluded.planned_minutes`,
          actualSeconds: sql`excluded.actual_seconds`,
          startedAt: sql`excluded.started_at`,
          endedAt: sql`excluded.ended_at`,
          status: sql`excluded.status`,
          note: sql`excluded.note`,
          updatedAt: sql`excluded.updated_at`,
          deletedAt: sql`excluded.deleted_at`,
        },
        setWhere: sql`excluded.updated_at >= ${focusSessions.updatedAt}`,
      });
  }
  return rows.map((r) => r.id);
}

async function upsertUserSettings(
  db: Database,
  rows: SyncUserSettingsInput[]
): Promise<string[]> {
  for (const batch of chunkArray(rows)) {
    await db
      .insert(userSettings)
      .values(
        batch.map((item) => ({
          id: item.id,
          userId: item.user_id,
          defaultFocusMin: item.default_focus_min,
          shortBreakMin: item.short_break_min,
          longBreakMin: item.long_break_min,
          dailyGoalMin: item.daily_goal_min,
          autoStartBreak: item.auto_start_break,
          themeMode: item.theme_mode,
          soundKey: item.sound_key,
          customNotifTitle: item.custom_notif_title,
          customNotifBody: item.custom_notif_body,
          vibrationEnabled: item.vibration_enabled,
          updatedAt: new Date(item.updated_at),
        }))
      )
      .onConflictDoUpdate({
        target: userSettings.id,
        set: {
          userId: sql`excluded.user_id`,
          defaultFocusMin: sql`excluded.default_focus_min`,
          shortBreakMin: sql`excluded.short_break_min`,
          longBreakMin: sql`excluded.long_break_min`,
          dailyGoalMin: sql`excluded.daily_goal_min`,
          autoStartBreak: sql`excluded.auto_start_break`,
          themeMode: sql`excluded.theme_mode`,
          soundKey: sql`excluded.sound_key`,
          customNotifTitle: sql`excluded.custom_notif_title`,
          customNotifBody: sql`excluded.custom_notif_body`,
          vibrationEnabled: sql`excluded.vibration_enabled`,
          updatedAt: sql`excluded.updated_at`,
        },
        setWhere: sql`excluded.updated_at >= ${userSettings.updatedAt}`,
      });
  }
  return rows.map((r) => r.id);
}

export async function pushSyncChanges(db: Database, payload: SyncPushPayload) {
  const syncedSubjects = await upsertSubjects(db, payload.subjects);
  const syncedTasks = await upsertTasks(db, payload.tasks);
  const syncedSessions = await upsertFocusSessions(db, payload.focus_sessions);
  const syncedSettings = await upsertUserSettings(db, payload.user_settings);

  return {
    synced: {
      subjects: syncedSubjects,
      tasks: syncedTasks,
      focus_sessions: syncedSessions,
      user_settings: syncedSettings,
    },
    server_time: new Date().toISOString(),
  };
}

export async function pullSyncChanges(
  db: Database,
  options: { since?: string; userId: string }
) {
  const serverTime = new Date().toISOString();
  const sinceDate = options.since ? new Date(options.since) : null;

  const [subjectRows, taskRows, sessionRows, settingsRows] = await Promise.all([
    db
      .select()
      .from(subjects)
      .where(
        sinceDate
          ? and(eq(subjects.userId, options.userId), gt(subjects.updatedAt, sinceDate))
          : eq(subjects.userId, options.userId)
      ),
    db
      .select()
      .from(tasks)
      .where(
        sinceDate
          ? and(eq(tasks.userId, options.userId), gt(tasks.updatedAt, sinceDate))
          : eq(tasks.userId, options.userId)
      ),
    db
      .select()
      .from(focusSessions)
      .where(
        sinceDate
          ? and(
              eq(focusSessions.userId, options.userId),
              gt(focusSessions.updatedAt, sinceDate)
            )
          : eq(focusSessions.userId, options.userId)
      ),
    db
      .select()
      .from(userSettings)
      .where(
        sinceDate
          ? and(
              eq(userSettings.userId, options.userId),
              gt(userSettings.updatedAt, sinceDate)
            )
          : eq(userSettings.userId, options.userId)
      ),
  ]);

  return {
    subjects: subjectRows.map(serializeSubject),
    tasks: taskRows.map(serializeTask),
    focus_sessions: sessionRows.map(serializeFocusSession),
    user_settings: settingsRows.map(serializeUserSettings),
    server_time: serverTime,
  };
}
