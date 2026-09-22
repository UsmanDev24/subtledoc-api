ALTER TABLE "users" RENAME COLUMN "verified" TO "emailVerified";--> statement-breakpoint
ALTER TABLE "users" RENAME COLUMN "fullName" TO "name";--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "avatarSize" integer;--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "firstName";--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "lastName";--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "emailVerified" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "name" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "email" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "twoFactorEnabled" SET NOT NULL;