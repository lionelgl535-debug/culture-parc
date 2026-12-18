CREATE TABLE `orders` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`mode` text NOT NULL,
	`status` text NOT NULL,
	`created` integer NOT NULL,
	`total` integer NOT NULL,
	`booking` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `orders_owner` ON `orders` (`owner`,`created`);