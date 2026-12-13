import { z } from 'zod';

const isoTimestampSchema = z
  .string()
  .refine((val) => !Number.isNaN(Date.parse(val)), {
    message: 'Must be a valid ISO-8601 timestamp',
  });

const epochOrIsoSchema = z.union([
  z.number().int().nonnegative(),
  isoTimestampSchema,
]);

export const syncSubjectSchema = z.object({
  id: z.string().min(1),
  user_id: z.string().min(1).default('local-owner'),
  name: z.string().min(1).max(120),
  color_hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/, 'Must be a 6-digit hex color'),
  icon: z.string().min(1).max(64).default('book-open'),
  is_default: z.boolean().default(false),
  created_at: isoTimestampSchema,
  updated_at: isoTimestampSchema,
  deleted_at: isoTimestampSchema.nullable().optional().default(null),
});

export const syncTaskSchema = z.object({
  id: z.string().min(1),
  user_id: z.string().min(1).default('local-owner'),
  subject_id: z.string().min(1),
  title: z.string().min(1).max(300),
  notes: z.string().max(4000).nullable().optional().default(null),
  priority: z.enum(['low', 'medium', 'high']).default('medium'),
  due_date: z.string().nullable().optional().default(null),
  estimated_sessions: z.number().int().min(1).max(100).default(1),
  completed_sessions: z.number().int().min(0).max(1000).default(0),
  is_completed: z.boolean().default(false),
  completed_at: isoTimestampSchema.nullable().optional().default(null),
  created_at: isoTimestampSchema,
  updated_at: isoTimestampSchema,
  deleted_at: isoTimestampSchema.nullable().optional().default(null),
});

export const syncFocusSessionSchema = z.object({
  id: z.string().min(1),
  user_id: z.string().min(1).default('local-owner'),
  task_id: z.string().nullable().optional().default(null),
  subject_id: z.string().min(1),
  mode: z.enum(['countdown', 'stopwatch']),
  planned_minutes: z.number().int().min(0).max(1440),
  actual_seconds: z.number().int().min(0).max(86400),
  started_at: epochOrIsoSchema,
  ended_at: epochOrIsoSchema,
  status: z.enum(['completed', 'interrupted']),
  note: z.string().max(2000).nullable().optional().default(null),
  created_at: isoTimestampSchema,
  updated_at: isoTimestampSchema,
  deleted_at: isoTimestampSchema.nullable().optional().default(null),
});

export const syncUserSettingsSchema = z.object({
  id: z.string().min(1).default('default'),
  user_id: z.string().min(1).default('local-owner'),
  default_focus_min: z.number().int().min(1).max(240).default(25),
  short_break_min: z.number().int().min(1).max(60).default(5),
  long_break_min: z.number().int().min(1).max(120).default(15),
  daily_goal_min: z.number().int().min(10).max(1440).default(120),
  auto_start_break: z.boolean().default(false),
  theme_mode: z.enum(['light', 'dark', 'system']).default('light'),
  sound_key: z.string().min(1).default('bell'),
  custom_notif_title: z.string().min(1).max(200),
  custom_notif_body: z.string().min(1).max(500),
  vibration_enabled: z.boolean().default(true),
  updated_at: isoTimestampSchema,
});

export const syncPushPayloadSchema = z.object({
  subjects: z.array(syncSubjectSchema).default([]),
  tasks: z.array(syncTaskSchema).default([]),
  focus_sessions: z.array(syncFocusSessionSchema).default([]),
  user_settings: z.array(syncUserSettingsSchema).default([]),
});

export const syncPullQuerySchema = z.object({
  since: isoTimestampSchema.optional(),
  user_id: z.string().min(1).default('local-owner'),
});

export const analyticsSummaryQuerySchema = z.object({
  period: z.enum(['daily', 'weekly', 'monthly', 'yearly']).default('weekly'),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .optional(),
  user_id: z.string().min(1).default('local-owner'),
});

export type SyncPushPayload = z.infer<typeof syncPushPayloadSchema>;
export type SyncSubjectInput = z.infer<typeof syncSubjectSchema>;
export type SyncTaskInput = z.infer<typeof syncTaskSchema>;
export type SyncFocusSessionInput = z.infer<typeof syncFocusSessionSchema>;
export type SyncUserSettingsInput = z.infer<typeof syncUserSettingsSchema>;
