ALTER TABLE `buildings` ADD `status` text DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE `unit_rooms` ADD `status` text DEFAULT 'active' NOT NULL;