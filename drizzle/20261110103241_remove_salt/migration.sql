ALTER TABLE "users" DROP COLUMN "kdfSalt";--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "kdfVersion" SET DEFAULT 1;