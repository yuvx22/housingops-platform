CREATE TABLE `simulation_clock` (
	`id` text PRIMARY KEY NOT NULL,
	`current_instant` text NOT NULL,
	`baseline_instant` text NOT NULL,
	`created_at` text DEFAULT (current_timestamp) NOT NULL,
	`updated_at` text DEFAULT (current_timestamp) NOT NULL
);
