CREATE TABLE `mail_challenges` (
	`account` text PRIMARY KEY NOT NULL,
	`nonce` text NOT NULL,
	`digest` text NOT NULL,
	`expires` integer NOT NULL,
	`tries` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `mail_expiry` ON `mail_challenges` (`expires`);--> statement-breakpoint
CREATE TABLE `mail_settings` (
	`id` integer PRIMARY KEY NOT NULL,
	`encrypted` text NOT NULL
);
