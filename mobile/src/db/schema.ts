import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

export const subjects = sqliteTable('subjects', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().default('local-owner'),
  name: text('name').notNull(),
  colorHex: text('color_hex').notNull(),
  icon: text('icon').notNull().default('book-open'),
  isDefault: integer('is_default', { mode: 'boolean' }).notNull().default(false),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
  syncStatus: text('sync_status', { enum: ['pending', 'synced'] })
    .notNull()
    .default('pending'),
});

export const tasks = sqliteTable('tasks', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().default('local-owner'),
  subjectId: text('subject_id')
    .notNull()
    .references(() => subjects.id),
  title: text('title').notNull(),
  notes: text('notes'),
  priority: text('priority', { enum: ['low', 'medium', 'high'] })
    .notNull()
    .default('medium'),
  dueDate: text('due_date'),
  estimatedSessions: integer('estimated_sessions').notNull().default(1),
  completedSessions: integer('completed_sessions').notNull().default(0),
  isCompleted: integer('is_completed', { mode: 'boolean' }).notNull().default(false),
  completedAt: text('completed_at'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
  syncStatus: text('sync_status', { enum: ['pending', 'synced'] })
    .notNull()
    .default('pending'),
});

export const focusSessions = sqliteTable('focus_sessions', {
  id: text('id').primaryKey(),
  userId: text('user_id').notNull().default('local-owner'),
  taskId: text('task_id').references(() => tasks.id),
  subjectId: text('subject_id')
    .notNull()
    .references(() => subjects.id),
  mode: text('mode', { enum: ['countdown', 'stopwatch'] })
    .notNull()
    .default('countdown'),
  plannedMinutes: integer('planned_minutes').notNull(),
  actualSeconds: integer('actual_seconds').notNull(),
  startedAt: integer('started_at').notNull(),
  endedAt: integer('ended_at').notNull(),
  status: text('status', { enum: ['completed', 'interrupted'] })
    .notNull()
    .default('completed'),
  note: text('note'),
  createdAt: text('created_at').notNull(),
  updatedAt: text('updated_at').notNull(),
  deletedAt: text('deleted_at'),
  syncStatus: text('sync_status', { enum: ['pending', 'synced'] })
    .notNull()
    .default('pending'),
});

export const userSettings = sqliteTable('user_settings', {
  id: text('id').primaryKey().default('default'),
  userId: text('user_id').notNull().default('local-owner'),
  defaultFocusMin: integer('default_focus_min').notNull().default(25),
  shortBreakMin: integer('short_break_min').notNull().default(5),
  longBreakMin: integer('long_break_min').notNull().default(15),
  dailyGoalMin: integer('daily_goal_min').notNull().default(120),
  autoStartBreak: integer('auto_start_break', { mode: 'boolean' })
    .notNull()
    .default(false),
  themeMode: text('theme_mode', { enum: ['light', 'dark', 'system'] })
    .notNull()
    .default('light'),
  soundKey: text('sound_key').notNull().default('bell'),
  customNotifTitle: text('custom_notif_title')
    .notNull()
    .default('Focus Session Complete!'),
  customNotifBody: text('custom_notif_body')
    .notNull()
    .default('Great work! Time to take a short break.'),
  vibrationEnabled: integer('vibration_enabled', { mode: 'boolean' })
    .notNull()
    .default(true),
  updatedAt: text('updated_at').notNull(),
  syncStatus: text('sync_status', { enum: ['pending', 'synced'] })
    .notNull()
    .default('pending'),
});

export const activeTimer = sqliteTable('active_timer', {
  id: text('id').primaryKey().default('current'),
  mode: text('mode', { enum: ['countdown', 'stopwatch'] }).notNull(),
  subjectId: text('subject_id').notNull(),
  taskId: text('task_id'),
  plannedSeconds: integer('planned_seconds').notNull(),
  startedAt: integer('started_at').notNull(),
  targetEndTime: integer('target_end_time'),
  pausedAt: integer('paused_at'),
  accumulatedPausedMs: integer('accumulated_paused_ms').notNull().default(0),
  notificationId: text('notification_id'),
  status: text('status', { enum: ['running', 'paused'] }).notNull(),
});

export const syncMeta = sqliteTable('sync_meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export type SubjectRecord = typeof subjects.$inferSelect;
export type TaskRecord = typeof tasks.$inferSelect;
export type FocusSessionRecord = typeof focusSessions.$inferSelect;
export type UserSettingsRecord = typeof userSettings.$inferSelect;
export type ActiveTimerRecord = typeof activeTimer.$inferSelect;
