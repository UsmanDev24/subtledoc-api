ALTER TABLE "user_keys" ADD COLUMN "accountKeyIv" varchar(16) NOT NULL;--> statement-breakpoint
ALTER TABLE "user_keys" ADD COLUMN "accountKeyIvRec" varchar(16);--> statement-breakpoint
ALTER TABLE "user_keys" DROP COLUMN "accountKeyNonce";--> statement-breakpoint
ALTER TABLE "user_keys" DROP COLUMN "accountKeyNonceRec";