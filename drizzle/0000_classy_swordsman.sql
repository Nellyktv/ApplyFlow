CREATE TABLE `accounts` (
	`owner` text PRIMARY KEY NOT NULL,
	`workspace` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL
);
