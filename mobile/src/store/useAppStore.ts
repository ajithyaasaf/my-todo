import { create } from 'zustand';
import { bootstrapLocalDatabase, DEFAULT_USER_SETTINGS } from '../db/client';
import {
  clearActiveTimerRecord,
  clearSampleData,
  createFocusSession,
  createSubject,
  createTask,
  deleteFocusSession,
  deleteSubject,
  deleteTask,
  getActiveTimerRecord,
  getPendingSyncCounts,
  getSyncMetadata,
  getUserSettingsRecord,
  incrementTaskSessionCount,
  listFocusSessions,
  listSubjects,
  listTasks,
  saveActiveTimerRecord,
  seedSample90DayData,
  setSyncMetaValue,
  updateFocusSession,
  updateSubject,
  updateTask,
  updateUserSettingsRecord,
} from '../db/repository';
import type {
  FocusSessionRecord,
  SubjectRecord,
  TaskRecord,
  UserSettingsRecord,
} from '../db/schema';
import { AppState as RNAppState } from 'react-native';
import {
  cancelScheduledNotification,
  configureNotificationHandler,
  ensureExactAlarmPermission,
  ensureNotificationPermissions,
  getNotificationPermissionState,
  openAppNotificationSettings,
  scheduleFocusEndNotification,
  setupNotificationChannels,
  triggerForegroundCompletionAlert,
} from '../services/notifications';
import { runTwoWaySync, type SyncRunResult } from '../services/sync';
import {
  applyExtendToTimer,
  applyPauseToTimer,
  applyResumeToTimer,
  computeTimerSnapshot,
  type ActiveTimerState,
  type TimerSnapshot,
} from '../utils/timerMath';

interface AppState {
  isHydrated: boolean;
  subjects: SubjectRecord[];
  tasks: TaskRecord[];
  focusSessions: FocusSessionRecord[];
  settings: UserSettingsRecord;
  pendingSyncCount: number;
  apiUrl: string;
  apiKey: string;
  lastSyncedAt: string | null;
  isSyncing: boolean;
  lastSyncMessage: string | null;

  // Focus timer UI state
  timerMode: 'countdown' | 'stopwatch';
  selectedMinutes: number;
  selectedSubjectId: string | null;
  selectedTaskId: string | null;
  activeTimer: ActiveTimerState | null;
  timerSnapshot: TimerSnapshot;
  zenMode: boolean;
  completionNotice: string | null;
  notificationWarning: string | null;

  // Lifecycle & data loading
  hydrateApp: () => Promise<void>;
  refreshData: () => Promise<void>;
  reconcileOnForeground: () => Promise<void>;
  tickTimer: () => Promise<void>;
  requestOrOpenNotificationSettings: () => Promise<void>;

  // Focus controls
  setTimerMode: (mode: 'countdown' | 'stopwatch') => void;
  setSelectedMinutes: (minutes: number) => void;
  setSelectedSubjectId: (subjectId: string) => void;
  setSelectedTaskId: (taskId: string | null) => void;
  selectTaskAndPrepareFocus: (task: TaskRecord) => void;
  setZenMode: (enabled: boolean) => void;
  dismissCompletionNotice: () => void;

  startFocus: () => Promise<void>;
  pauseFocus: () => Promise<void>;
  resumeFocus: () => Promise<void>;
  extendFocusMinutes: (extraMin?: number) => Promise<void>;
  finishFocusEarly: () => Promise<void>;
  discardFocus: () => Promise<void>;

  // Subjects & Tasks CRUD
  addSubject: (input: { name: string; colorHex: string; icon?: string }) => Promise<void>;
  editSubject: (id: string, patch: { name?: string; colorHex?: string }) => Promise<void>;
  removeSubject: (id: string) => Promise<void>;

  addTask: (input: {
    subjectId: string;
    title: string;
    notes?: string | null;
    priority: 'low' | 'medium' | 'high';
    dueDate?: string | null;
    estimatedSessions: number;
  }) => Promise<void>;
  editTask: (
    id: string,
    patch: Partial<{
      subjectId: string;
      title: string;
      notes: string | null;
      priority: 'low' | 'medium' | 'high';
      dueDate: string | null;
      estimatedSessions: number;
    }>
  ) => Promise<void>;
  toggleTaskCompletion: (task: TaskRecord) => Promise<void>;
  removeTask: (id: string) => Promise<void>;

  // Focus Sessions history & manual entry
  logManualSession: (input: {
    subjectId: string;
    taskId?: string | null;
    durationMinutes: number;
    startedAtMs: number;
    note?: string | null;
  }) => Promise<void>;
  editFocusSession: (
    id: string,
    patch: {
      subjectId?: string;
      durationMinutes?: number;
      startedAtMs?: number;
      note?: string | null;
    }
  ) => Promise<void>;
  removeFocusSession: (id: string) => Promise<void>;

  // Settings, Sync & Dev Utilities
  updateSettings: (
    patch: Partial<Omit<UserSettingsRecord, 'id' | 'userId' | 'updatedAt' | 'syncStatus'>>
  ) => Promise<void>;
  saveSyncCredentials: (apiUrl: string, apiKey: string) => Promise<void>;
  syncNow: (options?: { silent?: boolean }) => Promise<SyncRunResult>;
  scheduleAutoSync: (delayMs?: number) => void;
  onNetworkReconnect: () => void;
  seedSampleData: () => Promise<void>;
  clearSampleDataAction: () => Promise<void>;
}

const DEFAULT_SNAPSHOT: TimerSnapshot = {
  displaySeconds: 25 * 60,
  elapsedSeconds: 0,
  remainingSeconds: 25 * 60,
  progress: 0,
  isExpired: false,
};

let finalizingLock = false;
let autoSyncTimer: ReturnType<typeof setTimeout> | null = null;

export const useAppStore = create<AppState>((set, get) => ({
  isHydrated: false,
  subjects: [],
  tasks: [],
  focusSessions: [],
  settings: {
    ...DEFAULT_USER_SETTINGS,
    updatedAt: new Date().toISOString(),
    syncStatus: 'pending',
  },
  pendingSyncCount: 0,
  apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3001',
  apiKey: process.env.EXPO_PUBLIC_SYNC_API_KEY ?? '',
  lastSyncedAt: null,
  isSyncing: false,
  lastSyncMessage: null,

  timerMode: 'countdown',
  selectedMinutes: 25,
  selectedSubjectId: null,
  selectedTaskId: null,
  activeTimer: null,
  timerSnapshot: DEFAULT_SNAPSHOT,
  zenMode: false,
  completionNotice: null,
  notificationWarning: null,

  hydrateApp: async () => {
    configureNotificationHandler();
    const perm = await ensureNotificationPermissions();
    await setupNotificationChannels();
    const fullState = await getNotificationPermissionState();
    await bootstrapLocalDatabase();

    const [subjList, taskList, sessList, settingsRow, syncMeta, pending, activeRow] =
      await Promise.all([
        listSubjects(),
        listTasks(),
        listFocusSessions(),
        getUserSettingsRecord(),
        getSyncMetadata(),
        getPendingSyncCounts(),
        getActiveTimerRecord(),
      ]);

    const defaultSubjectId = subjList[0]?.id ?? null;
    const restoredTimer: ActiveTimerState | null = activeRow
      ? {
          id: activeRow.id,
          mode: activeRow.mode,
          subjectId: activeRow.subjectId,
          taskId: activeRow.taskId,
          plannedSeconds: activeRow.plannedSeconds,
          startedAt: activeRow.startedAt,
          targetEndTime: activeRow.targetEndTime,
          pausedAt: activeRow.pausedAt,
          accumulatedPausedMs: activeRow.accumulatedPausedMs,
          notificationId: activeRow.notificationId,
          status: activeRow.status,
        }
      : null;

    set({
      isHydrated: true,
      subjects: subjList,
      tasks: taskList,
      focusSessions: sessList,
      settings: settingsRow,
      selectedMinutes: settingsRow.defaultFocusMin,
      selectedSubjectId: restoredTimer?.subjectId ?? defaultSubjectId,
      selectedTaskId: restoredTimer?.taskId ?? null,
      timerMode: restoredTimer?.mode ?? 'countdown',
      activeTimer: restoredTimer,
      pendingSyncCount: pending.totalCount,
      apiUrl: syncMeta.apiUrl,
      apiKey: syncMeta.apiKey,
      lastSyncedAt: syncMeta.lastSyncedAt,
      timerSnapshot: restoredTimer
        ? computeTimerSnapshot(restoredTimer, Date.now())
        : {
            displaySeconds: settingsRow.defaultFocusMin * 60,
            elapsedSeconds: 0,
            remainingSeconds: settingsRow.defaultFocusMin * 60,
            progress: 0,
            isExpired: false,
          },
      notificationWarning: !perm.granted
        ? perm.canAskAgain
          ? 'Notifications are off. Tap to enable focus completion alerts.'
          : 'Notifications are blocked in Android Settings. Tap to enable.'
        : !fullState.exactAlarmGranted
        ? 'Exact Alarm permission is off. Tap to allow "Alarms & reminders".'
        : null,
    });

    await get().reconcileOnForeground();
    get().scheduleAutoSync(400);
  },

  requestOrOpenNotificationSettings: async () => {
    const perm = await ensureNotificationPermissions();
    if (!perm.granted) {
      if (!perm.canAskAgain) {
        await openAppNotificationSettings();
      }
      set({
        notificationWarning:
          'Notifications are blocked in Android Settings. Enable them to hear timer alerts.',
      });
      return;
    }

    await setupNotificationChannels();
    const exactOk = await ensureExactAlarmPermission();
    if (!exactOk) {
      set({
        notificationWarning:
          'Exact Alarm permission is off. Tap to allow "Alarms & reminders".',
      });
      return;
    }

    set({ notificationWarning: null });
  },

  refreshData: async () => {
    const [subjList, taskList, sessList, settingsRow, syncMeta, pending] =
      await Promise.all([
        listSubjects(),
        listTasks(),
        listFocusSessions(),
        getUserSettingsRecord(),
        getSyncMetadata(),
        getPendingSyncCounts(),
      ]);

    const currentSelectedSubject = get().selectedSubjectId;
    const subjectStillExists = subjList.some((s) => s.id === currentSelectedSubject);

    set({
      subjects: subjList,
      tasks: taskList,
      focusSessions: sessList,
      settings: settingsRow,
      selectedSubjectId: subjectStillExists
        ? currentSelectedSubject
        : (subjList[0]?.id ?? null),
      pendingSyncCount: pending.totalCount,
      apiUrl: syncMeta.apiUrl,
      apiKey: syncMeta.apiKey,
      lastSyncedAt: syncMeta.lastSyncedAt,
    });
  },

  reconcileOnForeground: async () => {
    const permState = await getNotificationPermissionState();
    if (permState.granted && permState.exactAlarmGranted) {
      if (get().notificationWarning) {
        set({ notificationWarning: null });
      }
    }

    const { activeTimer } = get();
    if (activeTimer) {
      const now = Date.now();
      const snapshot = computeTimerSnapshot(activeTimer, now);

      if (snapshot.isExpired && !finalizingLock) {
        finalizingLock = true;
        try {
          await cancelScheduledNotification(activeTimer.notificationId);
          const endedAt = activeTimer.targetEndTime ?? now;
          const plannedMinutes = Math.max(1, Math.round(activeTimer.plannedSeconds / 60));

          await createFocusSession({
            subjectId: activeTimer.subjectId,
            taskId: activeTimer.taskId,
            mode: activeTimer.mode,
            plannedMinutes,
            actualSeconds: activeTimer.plannedSeconds,
            startedAt: activeTimer.startedAt,
            endedAt,
            status: 'completed',
          });

          if (activeTimer.taskId) {
            await incrementTaskSessionCount(activeTimer.taskId);
          }

          await clearActiveTimerRecord();
          const selectedMin = get().selectedMinutes;
          const { settings, subjects } = get();
          const isForegroundFreshExpiry =
            RNAppState.currentState === 'active' && now - endedAt < 5000;

          if (isForegroundFreshExpiry) {
            const subjName =
              subjects.find((s) => s.id === activeTimer.subjectId)?.name ?? 'Study';
            void triggerForegroundCompletionAlert({
              soundKey: settings.soundKey,
              vibrationEnabled: settings.vibrationEnabled,
              titleTemplate: settings.customNotifTitle,
              bodyTemplate: settings.customNotifBody,
              durationMinutes: plannedMinutes,
              subjectName: subjName,
            });
          }

          set({
            activeTimer: null,
            zenMode: false,
            completionNotice: `Completed ${plannedMinutes}m focus session!`,
            timerSnapshot: {
              displaySeconds: selectedMin * 60,
              elapsedSeconds: 0,
              remainingSeconds: selectedMin * 60,
              progress: 0,
              isExpired: false,
            },
          });
          await get().refreshData();
          get().scheduleAutoSync(800);
        } finally {
          finalizingLock = false;
        }
        return;
      }

      set({ timerSnapshot: snapshot });
    }

    const { pendingSyncCount, lastSyncedAt } = get();
    const stale =
      !lastSyncedAt || Date.now() - Date.parse(lastSyncedAt) > 120_000;
    if (pendingSyncCount > 0 || stale) {
      get().scheduleAutoSync(1000);
    }
  },

  tickTimer: async () => {
    const { activeTimer } = get();
    if (!activeTimer) return;
    const snapshot = computeTimerSnapshot(activeTimer, Date.now());
    if (snapshot.isExpired) {
      await get().reconcileOnForeground();
      return;
    }
    set({ timerSnapshot: snapshot });
  },

  setTimerMode: (mode) => {
    if (get().activeTimer) return;
    const mins = get().selectedMinutes;
    set({
      timerMode: mode,
      timerSnapshot:
        mode === 'countdown'
          ? {
              displaySeconds: mins * 60,
              elapsedSeconds: 0,
              remainingSeconds: mins * 60,
              progress: 0,
              isExpired: false,
            }
          : {
              displaySeconds: 0,
              elapsedSeconds: 0,
              remainingSeconds: 0,
              progress: 0,
              isExpired: false,
            },
    });
  },

  setSelectedMinutes: (minutes) => {
    const clamped = Math.max(1, Math.min(240, Math.round(minutes)));
    const { activeTimer, timerMode } = get();
    if (!activeTimer) {
      set({
        selectedMinutes: clamped,
        timerSnapshot:
          timerMode === 'countdown'
            ? {
                displaySeconds: clamped * 60,
                elapsedSeconds: 0,
                remainingSeconds: clamped * 60,
                progress: 0,
                isExpired: false,
              }
            : get().timerSnapshot,
      });
      return;
    }

    // Allow changing focus duration dynamically while paused or running in countdown mode
    if (activeTimer.mode === 'countdown') {
      const now = Date.now();
      const currentSnapshot = computeTimerSnapshot(activeTimer, now);
      const newPlannedSeconds = Math.max(
        currentSnapshot.elapsedSeconds + 60,
        clamped * 60
      );
      const remainingMs = Math.max(
        60_000,
        (newPlannedSeconds - currentSnapshot.elapsedSeconds) * 1000
      );
      const refTime =
        activeTimer.status === 'paused' && activeTimer.pausedAt
          ? activeTimer.pausedAt
          : now;
      const updated: ActiveTimerState = {
        ...activeTimer,
        plannedSeconds: newPlannedSeconds,
        targetEndTime: refTime + remainingMs,
      };
      set({
        selectedMinutes: clamped,
        activeTimer: updated,
        timerSnapshot: computeTimerSnapshot(updated, now),
      });
      void (async () => {
        await cancelScheduledNotification(activeTimer.notificationId);
        let notificationId: string | null = null;
        if (updated.status === 'running' && updated.targetEndTime) {
          const subjName =
            get().subjects.find((s) => s.id === updated.subjectId)?.name ?? 'Study';
          const s = get().settings;
          const scheduled = await scheduleFocusEndNotification({
            targetEndTimeMs: updated.targetEndTime,
            soundKey: s.soundKey,
            vibrationEnabled: s.vibrationEnabled,
            titleTemplate: s.customNotifTitle,
            bodyTemplate: s.customNotifBody,
            durationMinutes: Math.round(updated.plannedSeconds / 60),
            subjectName: subjName,
          });
          notificationId = scheduled.id;
          set({ notificationWarning: scheduled.error ?? null });
        }
        const persisted = { ...updated, notificationId };
        await saveActiveTimerRecord(persisted);
        set({ activeTimer: persisted });
      })();
    }
  },

  setSelectedSubjectId: (subjectId) => {
    const active = get().activeTimer;
    if (active) {
      const updated = { ...active, subjectId };
      set({ selectedSubjectId: subjectId, activeTimer: updated });
      void saveActiveTimerRecord(updated);
      return;
    }
    set({ selectedSubjectId: subjectId, selectedTaskId: null });
  },

  setSelectedTaskId: (taskId) => {
    const task = taskId ? get().tasks.find((t) => t.id === taskId) : null;
    const active = get().activeTimer;
    if (active) {
      const updated = {
        ...active,
        taskId,
        subjectId: task ? task.subjectId : active.subjectId,
      };
      set({
        selectedTaskId: taskId,
        selectedSubjectId: updated.subjectId,
        activeTimer: updated,
      });
      void saveActiveTimerRecord(updated);
      return;
    }
    set({
      selectedTaskId: taskId,
      selectedSubjectId: task ? task.subjectId : get().selectedSubjectId,
    });
  },

  selectTaskAndPrepareFocus: (task) => {
    if (get().activeTimer) return;
    set({
      selectedTaskId: task.id,
      selectedSubjectId: task.subjectId,
    });
  },

  setZenMode: (enabled) => set({ zenMode: enabled }),
  dismissCompletionNotice: () => set({ completionNotice: null }),

  startFocus: async () => {
    const {
      activeTimer,
      timerMode,
      selectedMinutes,
      selectedSubjectId,
      selectedTaskId,
      subjects,
      settings,
    } = get();
    if (activeTimer) return;

    const subjectId = selectedSubjectId ?? subjects[0]?.id;
    if (!subjectId) return;

    const now = Date.now();
    const plannedSeconds =
      timerMode === 'countdown' ? selectedMinutes * 60 : selectedMinutes * 60;
    const targetEndTime =
      timerMode === 'countdown' ? now + plannedSeconds * 1000 : null;

    const subjectName = subjects.find((s) => s.id === subjectId)?.name ?? 'Study';
    const scheduled =
      timerMode === 'countdown' && targetEndTime
        ? await scheduleFocusEndNotification({
            targetEndTimeMs: targetEndTime,
            soundKey: settings.soundKey,
            vibrationEnabled: settings.vibrationEnabled,
            titleTemplate: settings.customNotifTitle,
            bodyTemplate: settings.customNotifBody,
            durationMinutes: selectedMinutes,
            subjectName,
          })
        : { id: null, error: undefined };

    const nextTimer: ActiveTimerState = {
      id: 'current',
      mode: timerMode,
      subjectId,
      taskId: selectedTaskId,
      plannedSeconds,
      startedAt: now,
      targetEndTime,
      pausedAt: null,
      accumulatedPausedMs: 0,
      notificationId: scheduled.id,
      status: 'running',
    };

    await saveActiveTimerRecord(nextTimer);
    set({
      activeTimer: nextTimer,
      completionNotice: null,
      notificationWarning: scheduled.error ?? null,
      timerSnapshot: computeTimerSnapshot(nextTimer, now),
    });
  },

  pauseFocus: async () => {
    const { activeTimer } = get();
    if (!activeTimer || activeTimer.status === 'paused') return;

    await cancelScheduledNotification(activeTimer.notificationId);
    const now = Date.now();
    const paused = applyPauseToTimer(activeTimer, now);
    await saveActiveTimerRecord(paused);
    set({
      activeTimer: paused,
      timerSnapshot: computeTimerSnapshot(paused, now),
    });
  },

  resumeFocus: async () => {
    const { activeTimer, subjects, settings } = get();
    if (!activeTimer || activeTimer.status === 'running') return;

    const now = Date.now();
    const resumed = applyResumeToTimer(activeTimer, now);
    let notificationId: string | null = null;

    if (resumed.mode === 'countdown' && resumed.targetEndTime) {
      const subjName =
        subjects.find((s) => s.id === resumed.subjectId)?.name ?? 'Study';
      const scheduled = await scheduleFocusEndNotification({
        targetEndTimeMs: resumed.targetEndTime,
        soundKey: settings.soundKey,
        vibrationEnabled: settings.vibrationEnabled,
        titleTemplate: settings.customNotifTitle,
        bodyTemplate: settings.customNotifBody,
        durationMinutes: Math.round(resumed.plannedSeconds / 60),
        subjectName: subjName,
      });
      notificationId = scheduled.id;
      set({ notificationWarning: scheduled.error ?? null });
    }

    const persisted = { ...resumed, notificationId };
    await saveActiveTimerRecord(persisted);
    set({
      activeTimer: persisted,
      timerSnapshot: computeTimerSnapshot(persisted, now),
    });
  },

  extendFocusMinutes: async (extraMin = 5) => {
    const { activeTimer, subjects, settings } = get();
    if (!activeTimer) return;

    const now = Date.now();
    await cancelScheduledNotification(activeTimer.notificationId);

    const extended = applyExtendToTimer(activeTimer, extraMin * 60, now);
    let notificationId: string | null = null;

    if (
      extended.mode === 'countdown' &&
      extended.status === 'running' &&
      extended.targetEndTime
    ) {
      const subjName =
        subjects.find((s) => s.id === extended.subjectId)?.name ?? 'Study';
      const scheduled = await scheduleFocusEndNotification({
        targetEndTimeMs: extended.targetEndTime,
        soundKey: settings.soundKey,
        vibrationEnabled: settings.vibrationEnabled,
        titleTemplate: settings.customNotifTitle,
        bodyTemplate: settings.customNotifBody,
        durationMinutes: Math.round(extended.plannedSeconds / 60),
        subjectName: subjName,
      });
      notificationId = scheduled.id;
      set({ notificationWarning: scheduled.error ?? null });
    }

    const persisted = { ...extended, notificationId };
    await saveActiveTimerRecord(persisted);
    set({
      activeTimer: persisted,
      selectedMinutes: Math.round(persisted.plannedSeconds / 60),
      timerSnapshot: computeTimerSnapshot(persisted, now),
    });
  },

  finishFocusEarly: async () => {
    const { activeTimer, selectedMinutes, timerMode } = get();
    if (!activeTimer) return;

    const now = Date.now();
    await cancelScheduledNotification(activeTimer.notificationId);

    const snapshot = computeTimerSnapshot(activeTimer, now);
    const actualSeconds = Math.max(1, snapshot.elapsedSeconds);
    const plannedMinutes = Math.max(1, Math.round(activeTimer.plannedSeconds / 60));

    await createFocusSession({
      subjectId: activeTimer.subjectId,
      taskId: activeTimer.taskId,
      mode: activeTimer.mode,
      plannedMinutes,
      actualSeconds,
      startedAt: activeTimer.startedAt,
      endedAt: now,
      status: 'completed',
    });

    if (activeTimer.taskId && actualSeconds >= 60) {
      await incrementTaskSessionCount(activeTimer.taskId);
    }

    await clearActiveTimerRecord();
    const savedMin = Math.max(1, Math.round(actualSeconds / 60));
    set({
      activeTimer: null,
      zenMode: false,
      completionNotice: `Saved ${savedMin}m focus session!`,
      timerSnapshot:
        timerMode === 'countdown'
          ? {
              displaySeconds: selectedMinutes * 60,
              elapsedSeconds: 0,
              remainingSeconds: selectedMinutes * 60,
              progress: 0,
              isExpired: false,
            }
          : {
              displaySeconds: 0,
              elapsedSeconds: 0,
              remainingSeconds: 0,
              progress: 0,
              isExpired: false,
            },
    });
    await get().refreshData();
    get().scheduleAutoSync(800);
  },

  discardFocus: async () => {
    const { activeTimer, selectedMinutes, timerMode } = get();
    if (!activeTimer) return;

    await cancelScheduledNotification(activeTimer.notificationId);
    await clearActiveTimerRecord();

    set({
      activeTimer: null,
      zenMode: false,
      timerSnapshot:
        timerMode === 'countdown'
          ? {
              displaySeconds: selectedMinutes * 60,
              elapsedSeconds: 0,
              remainingSeconds: selectedMinutes * 60,
              progress: 0,
              isExpired: false,
            }
          : {
              displaySeconds: 0,
              elapsedSeconds: 0,
              remainingSeconds: 0,
              progress: 0,
              isExpired: false,
            },
    });
  },

  addSubject: async (input) => {
    const created = await createSubject(input);
    await get().refreshData();
    if (!get().selectedSubjectId) {
      set({ selectedSubjectId: created.id });
    }
    get().scheduleAutoSync();
  },

  editSubject: async (id, patch) => {
    await updateSubject(id, patch);
    await get().refreshData();
    get().scheduleAutoSync();
  },

  removeSubject: async (id) => {
    await deleteSubject(id);
    await get().refreshData();
    get().scheduleAutoSync();
  },

  addTask: async (input) => {
    await createTask(input);
    await get().refreshData();
    get().scheduleAutoSync();
  },

  editTask: async (id, patch) => {
    await updateTask(id, patch);
    await get().refreshData();
    get().scheduleAutoSync();
  },

  toggleTaskCompletion: async (task) => {
    const nextCompleted = !task.isCompleted;
    await updateTask(task.id, {
      isCompleted: nextCompleted,
      completedAt: nextCompleted ? new Date().toISOString() : null,
    });
    await get().refreshData();
    get().scheduleAutoSync();
  },

  removeTask: async (id) => {
    await deleteTask(id);
    if (get().selectedTaskId === id) {
      set({ selectedTaskId: null });
    }
    await get().refreshData();
    get().scheduleAutoSync();
  },

  logManualSession: async (input) => {
    const durationSec = Math.max(60, Math.round(input.durationMinutes * 60));
    await createFocusSession({
      subjectId: input.subjectId,
      taskId: input.taskId ?? null,
      mode: 'countdown',
      plannedMinutes: input.durationMinutes,
      actualSeconds: durationSec,
      startedAt: input.startedAtMs,
      endedAt: input.startedAtMs + durationSec * 1000,
      status: 'completed',
      note: input.note ?? null,
    });
    if (input.taskId) {
      await incrementTaskSessionCount(input.taskId);
    }
    await get().refreshData();
    get().scheduleAutoSync();
  },

  editFocusSession: async (id, patch) => {
    const durationSec =
      patch.durationMinutes !== undefined
        ? Math.max(60, Math.round(patch.durationMinutes * 60))
        : undefined;
    await updateFocusSession(id, {
      subjectId: patch.subjectId,
      plannedMinutes: patch.durationMinutes,
      actualSeconds: durationSec,
      startedAt: patch.startedAtMs,
      endedAt:
        patch.startedAtMs !== undefined && durationSec !== undefined
          ? patch.startedAtMs + durationSec * 1000
          : undefined,
      note: patch.note,
    });
    await get().refreshData();
    get().scheduleAutoSync();
  },

  removeFocusSession: async (id) => {
    await deleteFocusSession(id);
    await get().refreshData();
    get().scheduleAutoSync();
  },

  updateSettings: async (patch) => {
    const updated = await updateUserSettingsRecord(patch);
    set({ settings: updated });
    if (patch.defaultFocusMin !== undefined && !get().activeTimer) {
      get().setSelectedMinutes(patch.defaultFocusMin);
    }
    await get().refreshData();
    get().scheduleAutoSync();
  },

  saveSyncCredentials: async (apiUrl, apiKey) => {
    await Promise.all([
      setSyncMetaValue('api_url', apiUrl.trim()),
      setSyncMetaValue('api_key', apiKey.trim()),
    ]);
    set({ apiUrl: apiUrl.trim(), apiKey: apiKey.trim() });
  },

  scheduleAutoSync: (delayMs = 1500) => {
    if (!get().isHydrated) return;
    if (autoSyncTimer) {
      clearTimeout(autoSyncTimer);
    }
    autoSyncTimer = setTimeout(() => {
      autoSyncTimer = null;
      void get().syncNow({ silent: true });
    }, delayMs);
  },

  onNetworkReconnect: () => {
    if (!get().isHydrated) return;
    if (get().pendingSyncCount > 0 || !get().lastSyncedAt) {
      get().scheduleAutoSync(500);
    }
  },

  syncNow: async (options) => {
    const silent = options?.silent ?? false;
    set({
      isSyncing: true,
      lastSyncMessage: silent ? get().lastSyncMessage : null,
    });
    const result = await runTwoWaySync();
    await get().refreshData();
    set({
      isSyncing: false,
      lastSyncMessage: result.ok
        ? result.pushedCount === 0 && result.pulledCount === 0
          ? 'Up to date'
          : `Synced: ${result.pushedCount} pushed, ${result.pulledCount} pulled`
        : silent && result.error?.startsWith('Offline')
        ? result.error
        : (result.error ?? 'Sync failed'),
    });
    return result;
  },

  seedSampleData: async () => {
    await seedSample90DayData();
    await get().refreshData();
  },

  clearSampleDataAction: async () => {
    await clearSampleData();
    await get().refreshData();
  },
}));
