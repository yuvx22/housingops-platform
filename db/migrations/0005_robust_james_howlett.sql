CREATE TABLE `pill_versions` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`version_number` integer NOT NULL,
	`status` text DEFAULT 'draft' NOT NULL,
	`source_workbook` text,
	`created_by_user_id` text,
	`approved_by_user_id` text,
	`approved_at` text,
	`activated_at` text,
	`superseded_at` text,
	`created_at` text DEFAULT (current_timestamp) NOT NULL,
	FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`created_by_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`approved_by_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `role_configurations` (
	`id` text PRIMARY KEY NOT NULL,
	`organization_id` text NOT NULL,
	`role_key` text NOT NULL,
	`display_label` text,
	`enabled` integer DEFAULT true NOT NULL,
	`notes` text,
	FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
ALTER TABLE `blueprint_provenance` ADD `pill_version_id` text REFERENCES pill_versions(id);--> statement-breakpoint
ALTER TABLE `checkout_records` ADD `organization_id` text DEFAULT 'org-bayview-housing' NOT NULL;--> statement-breakpoint
ALTER TABLE `inspections` ADD `organization_id` text DEFAULT 'org-bayview-housing' NOT NULL;--> statement-breakpoint
ALTER TABLE `issues` ADD `organization_id` text DEFAULT 'org-bayview-housing' NOT NULL;--> statement-breakpoint
ALTER TABLE `organizations` ADD `timezone` text;--> statement-breakpoint
ALTER TABLE `organizations` ADD `brand_primary_color` text;--> statement-breakpoint
ALTER TABLE `organizations` ADD `brand_logo_url` text;--> statement-breakpoint
ALTER TABLE `tasks` ADD `organization_id` text DEFAULT 'org-bayview-housing' NOT NULL;--> statement-breakpoint
ALTER TABLE `tasks` ADD `assigned_user_id` text REFERENCES users(id);--> statement-breakpoint
ALTER TABLE `vendors` ADD `organization_id` text DEFAULT 'org-bayview-housing' NOT NULL;--> statement-breakpoint
ALTER TABLE `work_orders` ADD `organization_id` text DEFAULT 'org-bayview-housing' NOT NULL;