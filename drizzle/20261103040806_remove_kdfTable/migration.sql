DROP TABLE "user_kdf";--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "kdfVersion" integer;--> statement-breakpoint
ALTER TABLE "users" ALTER COLUMN "kdfSalt" SET DATA TYPE varchar(24) USING "kdfSalt"::varchar(24);