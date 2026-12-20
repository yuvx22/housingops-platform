CREATE TABLE `feedback` (
	`id` text PRIMARY KEY NOT NULL,
	`submitted_by_user_id` text,
	`role_label` text NOT NULL,
	`category` text NOT NULL,
	`page` text,
	`message` text NOT NULL,
	`created_at` text DEFAULT (current_timestamp) NOT NULL,
	FOREIGN KEY (`submitted_by_user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE no action
);
