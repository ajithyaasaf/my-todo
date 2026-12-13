import NetInfo from '@react-native-community/netinfo';
import { sql } from 'drizzle-orm';
import { db } from '../db/client';
import {
  getPendingSyncCounts,
  getSyncMetadata,
  markRecordsSynced,
  setSyncMetaValue,
} from '../db/repository';
import { focusSessions, subjects, tasks, userSettings } from '../db/schema';

interface PulledPayload {
  subjects: Array<{
    id: string;
    user_id: string;
    name: string;
    color_hex: string;
    icon: string;
    is_default: boolean;
    created_at: string;
    updated_at: string;
    deleted_at: string | null;
  }>;
  tasks: Array<{
    id: string;
    user_id: string;
    subject_id: string;
    title: string;
    notes: string | null;
    priority: 'low' | 'medium' | 'high';
    due_date: string | null;
    estimated_sessions: number;
    completed_sessions: number;
    is_completed: boolean;
    completed_at: string | null;
    created_at: string;
    updated_at: string;
    deleted_at: string | null;
  }>;
  focus_sessions: Array<{
    id: string;
    user_id: string;
    task_id: string | null;
    subject_id: string;
    mode: 'countdown' | 'stopwatch';
    planned_minutes: number;
    actual_seconds: number;
    started_at: number;
    ended_at: number;
    status: 'completed' | 'interrupted';
    note: string | null;
    created_at: string;
    updated_at: string;
    deleted_at: string | null;
  }>;
  user_settings: Array<{
    id: string;
    user_id: string;
    default_focus_min: number;
    short_break_min: number;
    long_break_min: number;
    daily_goal_min: number;
    auto_start_break: boolean;
    theme_mode: 'light' | 'dark' | 'system';
    sound_key: string;
    custom_notif_title: string;
    custom_notif_body: string;
    vibration_enabled: boolean;
    updated_at: string;
  }>;
  server_time: string;
}

export interface SyncRunResult {
  ok: boolean;
  pushedCount: number;
  pulledCount: number;
  serverTime: string;
  error?: string;
}

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

async function applyPulledRecords(pulled: PulledPayload): Promise<number> {
  let count = 0;

  for (const s of pulled.subjects) {
    await db
      .insert(subjects)
      .values({
        id: s.id,
        userId: s.user_id,
        name: s.name,
        colorHex: s.color_hex,
        icon: s.icon,
        isDefault: s.is_default,
        createdAt: s.created_at,
        updatedAt: s.updated_at,
        deletedAt: s.deleted_at,
        syncStatus: 'synced',
      })
      .onConflictDoUpdate({
        target: subjects.id,
        set: {
          name: sql`excluded.name`,
          colorHex: sql`excluded.color_hex`,
          icon: sql`excluded.icon`,
          isDefault: sql`excluded.is_default`,
          updatedAt: sql`excluded.updated_at`,
          deletedAt: sql`excluded.deleted_at`,
          syncStatus: sql`'synced'`,
        },
        setWhere: sql`excluded.updated_at >= ${subjects.updatedAt}`,
      });
    count += 1;
  }

  for (const t of pulled.tasks) {
    await db
      .insert(tasks)
      .values({
        id: t.id,
        userId: t.user_id,
        subjectId: t.subject_id,
        title: t.title,
        notes: t.notes,
        priority: t.priority,
        dueDate: t.due_date,
        estimatedSessions: t.estimated_sessions,
        completedSessions: t.completed_sessions,
        isCompleted: t.is_completed,
        completedAt: t.completed_at,
        createdAt: t.created_at,
        updatedAt: t.updated_at,
        deletedAt: t.deleted_at,
        syncStatus: 'synced',
      })
      .onConflictDoUpdate({
        target: tasks.id,
        set: {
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
          syncStatus: sql`'synced'`,
        },
        setWhere: sql`excluded.updated_at >= ${tasks.updatedAt}`,
      });
    count += 1;
  }

  for (const f of pulled.focus_sessions) {
    await db
      .insert(focusSessions)
      .values({
        id: f.id,
        userId: f.user_id,
        taskId: f.task_id,
        subjectId: f.subject_id,
        mode: f.mode,
        plannedMinutes: f.planned_minutes,
        actualSeconds: f.actual_seconds,
        startedAt: f.started_at,
        endedAt: f.ended_at,
        status: f.status,
        note: f.note,
        createdAt: f.created_at,
        updatedAt: f.updated_at,
        deletedAt: f.deleted_at,
        syncStatus: 'synced',
      })
      .onConflictDoUpdate({
        target: focusSessions.id,
        set: {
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
          syncStatus: sql`'synced'`,
        },
        setWhere: sql`excluded.updated_at >= ${focusSessions.updatedAt}`,
      });
    count += 1;
  }

  for (const u of pulled.user_settings) {
    await db
      .insert(userSettings)
      .values({
        id: u.id,
        userId: u.user_id,
        defaultFocusMin: u.default_focus_min,
        shortBreakMin: u.short_break_min,
        longBreakMin: u.long_break_min,
        dailyGoalMin: u.daily_goal_min,
        autoStartBreak: u.auto_start_break,
        themeMode: u.theme_mode,
        soundKey: u.sound_key,
        customNotifTitle: u.custom_notif_title,
        customNotifBody: u.custom_notif_body,
        vibrationEnabled: u.vibration_enabled,
        updatedAt: u.updated_at,
        syncStatus: 'synced',
      })
      .onConflictDoUpdate({
        target: userSettings.id,
        set: {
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
          syncStatus: sql`'synced'`,
        },
        setWhere: sql`excluded.updated_at >= ${userSettings.updatedAt}`,
      });
    count += 1;
  }

  return count;
}

let activeSyncPromise: Promise<SyncRunResult> | null = null;

async function pullFromServer(baseUrl: string, apiKey: string, since: string | null) {
  const pullUrl = since
    ? `${baseUrl}/api/sync/pull?since=${encodeURIComponent(since)}`
    : `${baseUrl}/api/sync/pull`;

  const pullResp = await fetch(pullUrl, {
    headers: {
      'x-api-key': apiKey.trim(),
    },
  });

  if (!pullResp.ok) {
    const text = await pullResp.text();
    throw new Error(`Pull failed (${pullResp.status}): ${text}`);
  }

  const pullJson = (await pullResp.json()) as PulledPayload;
  const pulledCount = await applyPulledRecords(pullJson);
  return { pulledCount, serverTime: pullJson.server_time };
}

async function pushToServer(baseUrl: string, apiKey: string): Promise<number> {
  const pending = await getPendingSyncCounts();
  if (pending.totalCount === 0) return 0;

  const pushBody = {
    subjects: pending.subjects.map((s) => ({
      id: s.id,
      user_id: s.userId,
      name: s.name,
      color_hex: s.colorHex,
      icon: s.icon,
      is_default: s.isDefault,
      created_at: s.createdAt,
      updated_at: s.updatedAt,
      deleted_at: s.deletedAt,
    })),
    tasks: pending.tasks.map((t) => ({
      id: t.id,
      user_id: t.userId,
      subject_id: t.subjectId,
      title: t.title,
      notes: t.notes,
      priority: t.priority,
      due_date: t.dueDate,
      estimated_sessions: t.estimatedSessions,
      completed_sessions: t.completedSessions,
      is_completed: t.isCompleted,
      completed_at: t.completedAt,
      created_at: t.createdAt,
      updated_at: t.updatedAt,
      deleted_at: t.deletedAt,
    })),
    focus_sessions: pending.focusSessions.map((f) => ({
      id: f.id,
      user_id: f.userId,
      task_id: f.taskId,
      subject_id: f.subjectId,
      mode: f.mode,
      planned_minutes: f.plannedMinutes,
      actual_seconds: f.actualSeconds,
      started_at: f.startedAt,
      ended_at: f.endedAt,
      status: f.status,
      note: f.note,
      created_at: f.createdAt,
      updated_at: f.updatedAt,
      deleted_at: f.deletedAt,
    })),
    user_settings: pending.userSettings.map((u) => ({
      id: u.id,
      user_id: u.userId,
      default_focus_min: u.defaultFocusMin,
      short_break_min: u.shortBreakMin,
      long_break_min: u.longBreakMin,
      daily_goal_min: u.dailyGoalMin,
      auto_start_break: u.autoStartBreak,
      theme_mode: u.themeMode,
      sound_key: u.soundKey,
      custom_notif_title: u.customNotifTitle,
      custom_notif_body: u.customNotifBody,
      vibration_enabled: u.vibrationEnabled,
      updated_at: u.updatedAt,
    })),
  };

  const pushResp = await fetch(`${baseUrl}/api/sync/push`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey.trim(),
    },
    body: JSON.stringify(pushBody),
  });

  if (!pushResp.ok) {
    const text = await pushResp.text();
    throw new Error(`Push failed (${pushResp.status}): ${text}`);
  }

  const pushJson = (await pushResp.json()) as {
    synced: {
      subjects: string[];
      tasks: string[];
      focus_sessions: string[];
      user_settings: string[];
    };
  };

  await markRecordsSynced(pushJson.synced);
  return (
    pushJson.synced.subjects.length +
    pushJson.synced.tasks.length +
    pushJson.synced.focus_sessions.length +
    pushJson.synced.user_settings.length
  );
}

export async function runTwoWaySync(): Promise<SyncRunResult> {
  if (activeSyncPromise) {
    return activeSyncPromise;
  }

  activeSyncPromise = (async () => {
    const meta = await getSyncMetadata();
    const baseUrl = normalizeBaseUrl(meta.apiUrl);

    if (!baseUrl) {
      return {
        ok: false,
        pushedCount: 0,
        pulledCount: 0,
        serverTime: new Date().toISOString(),
        error: 'API URL is empty. Enter your FocusFlow API endpoint in Settings.',
      };
    }
    if (!meta.apiKey.trim()) {
      return {
        ok: false,
        pushedCount: 0,
        pulledCount: 0,
        serverTime: new Date().toISOString(),
        error: 'API Key is empty. Enter your SYNC_API_KEY in Settings.',
      };
    }

    const net = await NetInfo.fetch();
    if (net.isConnected === false) {
      return {
        ok: false,
        pushedCount: 0,
        pulledCount: 0,
        serverTime: new Date().toISOString(),
        error: 'Offline — changes queued locally and will auto-sync online.',
      };
    }

    try {
      let pushedCount = 0;
      let pulledCount = 0;
      let serverTime = new Date().toISOString();

      if (!meta.lastSyncedAt) {
        // Fresh install: pull existing cloud records before pushing seeded defaults
        const pulled = await pullFromServer(baseUrl, meta.apiKey, null);
        pulledCount = pulled.pulledCount;
        serverTime = pulled.serverTime;
        pushedCount = await pushToServer(baseUrl, meta.apiKey);
      } else {
        pushedCount = await pushToServer(baseUrl, meta.apiKey);
        const pulled = await pullFromServer(baseUrl, meta.apiKey, meta.lastSyncedAt);
        pulledCount = pulled.pulledCount;
        serverTime = pulled.serverTime;
      }

      await setSyncMetaValue('last_synced_at', serverTime);

      return {
        ok: true,
        pushedCount,
        pulledCount,
        serverTime,
      };
    } catch (err) {
      return {
        ok: false,
        pushedCount: 0,
        pulledCount: 0,
        serverTime: new Date().toISOString(),
        error: err instanceof Error ? err.message : 'Sync request failed',
      };
    }
  })();

  try {
    return await activeSyncPromise;
  } finally {
    activeSyncPromise = null;
  }
}
