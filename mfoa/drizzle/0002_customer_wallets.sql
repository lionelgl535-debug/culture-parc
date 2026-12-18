CREATE TABLE `customer_wallets` (
	`account` text PRIMARY KEY NOT NULL,
	`verifier` text NOT NULL,
	`sealed` text NOT NULL,
	`created` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `wallet_attempts` (
	`bucket` text PRIMARY KEY NOT NULL,
	`since` integer NOT NULL,
	`attempts` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `wallet_attempts_since` ON `wallet_attempts` (`since`);