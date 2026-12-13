CREATE TABLE `active_timer` (
	`id` text PRIMARY KEY DEFAULT 'current' NOT NULL,
	`mode` text NOT NULL,
	`subject_id` text NOT NULL,
	`task_id` text,
	`planned_seconds` integer NOT NULL,
	`started_at` integer NOT NULL,
	`target_end_time` integer,
	`paused_at` integer,
	`accumulated_paused_ms` integer DEFAULT 0 NOT NULL,
	`notification_id` text,
	`status` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `focus_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text DEFAULT 'local-owner' NOT NULL,
	`task_id` text,
	`subject_id` text NOT NULL,
	`mode` text DEFAULT 'countdown' NOT NULL,
	`planned_minutes` integer NOT NULL,
	`actual_seconds` integer NOT NULL,
	`started_at` integer NOT NULL,
	`ended_at` integer NOT NULL,
	`status` text DEFAULT 'completed' NOT NULL,
	`note` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`sync_status` text DEFAULT 'pending' NOT NULL,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `subjects` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text DEFAULT 'local-owner' NOT NULL,
	`name` text NOT NULL,
	`color_hex` text NOT NULL,
	`icon` text DEFAULT 'book-open' NOT NULL,
	`is_default` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`sync_status` text DEFAULT 'pending' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `sync_meta` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text DEFAULT 'local-owner' NOT NULL,
	`subject_id` text NOT NULL,
	`title` text NOT NULL,
	`notes` text,
	`priority` text DEFAULT 'medium' NOT NULL,
	`due_date` text,
	`estimated_sessions` integer DEFAULT 1 NOT NULL,
	`completed_sessions` integer DEFAULT 0 NOT NULL,
	`is_completed` integer DEFAULT false NOT NULL,
	`completed_at` text,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`deleted_at` text,
	`sync_status` text DEFAULT 'pending' NOT NULL,
	FOREIGN KEY (`subject_id`) REFERENCES `subjects`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `user_settings` (
	`id` text PRIMARY KEY DEFAULT 'default' NOT NULL,
	`user_id` text DEFAULT 'local-owner' NOT NULL,
	`default_focus_min` integer DEFAULT 25 NOT NULL,
	`short_break_min` integer DEFAULT 5 NOT NULL,
	`long_break_min` integer DEFAULT 15 NOT NULL,
	`daily_goal_min` integer DEFAULT 120 NOT NULL,
	`auto_start_break` integer DEFAULT false NOT NULL,
	`theme_mode` text DEFAULT 'light' NOT NULL,
	`sound_key` text DEFAULT 'bell' NOT NULL,
	`custom_notif_title` text DEFAULT 'Focus Session Complete!' NOT NULL,
	`custom_notif_body` text DEFAULT 'Great work! Time to take a short break.' NOT NULL,
	`vibration_enabled` integer DEFAULT true NOT NULL,
	`updated_at` text NOT NULL,
	`sync_status` text DEFAULT 'pending' NOT NULL
);
