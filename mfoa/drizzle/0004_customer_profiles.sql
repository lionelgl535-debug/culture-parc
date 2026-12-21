CREATE TABLE `customer_deliveries` (
	`id` text PRIMARY KEY NOT NULL,
	`sent` integer NOT NULL,
	`state` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `deliveries_sent` ON `customer_deliveries` (`sent`);--> statement-breakpoint
CREATE TABLE `customer_profiles` (
	`owner` text PRIMARY KEY NOT NULL,
	`encrypted` text NOT NULL,
	`subscribed` integer NOT NULL,
	`joined` integer NOT NULL,
	`subscribed_at` integer NOT NULL,
	`unsubscribe` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `customer_profiles_unsubscribe_unique` ON `customer_profiles` (`unsubscribe`);--> statement-breakpoint
ALTER TABLE `orders` ADD `reward` integer;--> statement-breakpoint
CREATE UNIQUE INDEX `orders_reward` ON `orders` (`owner`,`mode`,`reward`);