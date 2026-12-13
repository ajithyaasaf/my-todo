CREATE TABLE "focus_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text DEFAULT 'local-owner' NOT NULL,
	"task_id" text,
	"subject_id" text NOT NULL,
	"mode" text DEFAULT 'countdown' NOT NULL,
	"planned_minutes" integer NOT NULL,
	"actual_seconds" integer NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone NOT NULL,
	"status" text DEFAULT 'completed' NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "subjects" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text DEFAULT 'local-owner' NOT NULL,
	"name" text NOT NULL,
	"color_hex" text NOT NULL,
	"icon" text DEFAULT 'book-open' NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" text PRIMARY KEY NOT NULL,
	"user_id" text DEFAULT 'local-owner' NOT NULL,
	"subject_id" text NOT NULL,
	"title" text NOT NULL,
	"notes" text,
	"priority" text DEFAULT 'medium' NOT NULL,
	"due_date" text,
	"estimated_sessions" integer DEFAULT 1 NOT NULL,
	"completed_sessions" integer DEFAULT 0 NOT NULL,
	"is_completed" boolean DEFAULT false NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "user_settings" (
	"id" text PRIMARY KEY DEFAULT 'default' NOT NULL,
	"user_id" text DEFAULT 'local-owner' NOT NULL,
	"default_focus_min" integer DEFAULT 25 NOT NULL,
	"short_break_min" integer DEFAULT 5 NOT NULL,
	"long_break_min" integer DEFAULT 15 NOT NULL,
	"daily_goal_min" integer DEFAULT 120 NOT NULL,
	"auto_start_break" boolean DEFAULT false NOT NULL,
	"theme_mode" text DEFAULT 'light' NOT NULL,
	"sound_key" text DEFAULT 'bell' NOT NULL,
	"custom_notif_title" text DEFAULT 'Focus Session Complete!' NOT NULL,
	"custom_notif_body" text DEFAULT 'Great work! Time to take a short break.' NOT NULL,
	"vibration_enabled" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "focus_sessions" ADD CONSTRAINT "focus_sessions_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "focus_sessions" ADD CONSTRAINT "focus_sessions_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "focus_sessions_user_updated_idx" ON "focus_sessions" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "focus_sessions_started_idx" ON "focus_sessions" USING btree ("user_id","started_at");--> statement-breakpoint
CREATE INDEX "focus_sessions_subject_idx" ON "focus_sessions" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "subjects_user_updated_idx" ON "subjects" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "tasks_user_updated_idx" ON "tasks" USING btree ("user_id","updated_at");--> statement-breakpoint
CREATE INDEX "tasks_subject_idx" ON "tasks" USING btree ("subject_id");