CREATE TABLE `task_runs` (
	`id` text PRIMARY KEY NOT NULL,
	`task_id` text NOT NULL,
	`status` text DEFAULT 'running' NOT NULL,
	`error` text,
	`started_at` text NOT NULL,
	`finished_at` text,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `task_runs_task_id_idx` ON `task_runs` (`task_id`);--> statement-breakpoint
ALTER TABLE `messages` ADD `run_id` text REFERENCES task_runs(id);--> statement-breakpoint
ALTER TABLE `messages` ADD `sequence` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `messages` ADD `metadata` text;--> statement-breakpoint
CREATE INDEX `messages_task_id_idx` ON `messages` (`task_id`);--> statement-breakpoint
CREATE INDEX `messages_run_id_idx` ON `messages` (`run_id`);--> statement-breakpoint
CREATE INDEX `employees_team_id_idx` ON `employees` (`team_id`);--> statement-breakpoint
CREATE INDEX `projects_team_id_idx` ON `projects` (`team_id`);--> statement-breakpoint
CREATE INDEX `tasks_project_id_idx` ON `tasks` (`project_id`);--> statement-breakpoint
CREATE INDEX `tasks_assigned_employee_id_idx` ON `tasks` (`assigned_employee_id`);