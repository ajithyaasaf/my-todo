import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const subjects = pgTable(
  'subjects',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull().default('local-owner'),
    name: text('name').notNull(),
    colorHex: text('color_hex').notNull(),
    icon: text('icon').notNull().default('book-open'),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    index('subjects_user_updated_idx').on(table.userId, table.updatedAt),
  ]
);

export const tasks = pgTable(
  'tasks',
  {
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
    isCompleted: boolean('is_completed').notNull().default(false),
    completedAt: timestamp('completed_at', { withTimezone: true, mode: 'date' }),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    index('tasks_user_updated_idx').on(table.userId, table.updatedAt),
    index('tasks_subject_idx').on(table.subjectId),
  ]
);

export const focusSessions = pgTable(
  'focus_sessions',
  {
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
    startedAt: timestamp('started_at', { withTimezone: true, mode: 'date' }).notNull(),
    endedAt: timestamp('ended_at', { withTimezone: true, mode: 'date' }).notNull(),
    status: text('status', { enum: ['completed', 'interrupted'] })
      .notNull()
      .default('completed'),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp('deleted_at', { withTimezone: true, mode: 'date' }),
  },
  (table) => [
    index('focus_sessions_user_updated_idx').on(table.userId, table.updatedAt),
    index('focus_sessions_started_idx').on(table.userId, table.startedAt),
    index('focus_sessions_subject_idx').on(table.subjectId),
  ]
);

export const userSettings = pgTable('user_settings', {
  id: text('id').primaryKey().default('default'),
  userId: text('user_id').notNull().default('local-owner'),
  defaultFocusMin: integer('default_focus_min').notNull().default(25),
  shortBreakMin: integer('short_break_min').notNull().default(5),
  longBreakMin: integer('long_break_min').notNull().default(15),
  dailyGoalMin: integer('daily_goal_min').notNull().default(120),
  autoStartBreak: boolean('auto_start_break').notNull().default(false),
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
  vibrationEnabled: boolean('vibration_enabled').notNull().default(true),
  updatedAt: timestamp('updated_at', { withTimezone: true, mode: 'date' })
    .notNull()
    .defaultNow(),
});

export type SubjectRow = typeof subjects.$inferSelect;
export type TaskRow = typeof tasks.$inferSelect;
export type FocusSessionRow = typeof focusSessions.$inferSelect;
export type UserSettingsRow = typeof userSettings.$inferSelect;
