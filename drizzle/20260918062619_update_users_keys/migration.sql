ALTER TABLE "user_keys" DROP COLUMN "signPub";--> statement-breakpoint
ALTER TABLE "user_keys" ALTER COLUMN "boxPub" SET DATA TYPE varchar(44) USING "boxPub"::varchar(44);--> statement-breakpoint
ALTER TABLE "user_keys" ALTER COLUMN "kdfSalt" SET DATA TYPE varchar(24) USING "kdfSalt"::varchar(24);--> statement-breakpoint
ALTER TABLE "user_keys" ALTER COLUMN "encryptedBoxPriv" SET DATA TYPE varchar(64) USING "encryptedBoxPriv"::varchar(64);--> statement-breakpoint
ALTER TABLE "user_keys" ALTER COLUMN "boxPrivNonce" SET DATA TYPE varchar(32) USING "boxPrivNonce"::varchar(32);