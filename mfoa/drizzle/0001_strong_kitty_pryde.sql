CREATE TABLE `cinema_manager` (
	`id` integer PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `schedules` (
	`city` text PRIMARY KEY NOT NULL,
	`revision` integer NOT NULL,
	`programme` text NOT NULL
);
