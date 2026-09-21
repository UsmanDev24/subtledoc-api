ALTER TABLE "users" DROP CONSTRAINT "users_usernamekey_key";--> statement-breakpoint
ALTER TABLE "user_keys" ADD COLUMN "usernamekey" integer;--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "usernamekey";--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "kdfSalt" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "user_keys" ADD CONSTRAINT "user_keys_usernamekey_key" UNIQUE("usernamekey");