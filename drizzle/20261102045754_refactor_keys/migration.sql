CREATE TABLE "user_kdf" (
	"userId" uuid PRIMARY KEY,
	"kdfSalt" varchar(24) NOT NULL,
	"kdfVersion" integer DEFAULT 1 NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user_keys" DROP CONSTRAINT "user_keys_usernamekey_key";--> statement-breakpoint
ALTER TABLE "user_keys" ADD COLUMN "signPub" varchar(44) NOT NULL;--> statement-breakpoint
ALTER TABLE "user_keys" ADD COLUMN "encAccountKey" varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE "user_keys" ADD COLUMN "accountKeyNonce" varchar(32) NOT NULL;--> statement-breakpoint
ALTER TABLE "user_keys" ADD COLUMN "encAccountKeyRec" varchar(64);--> statement-breakpoint
ALTER TABLE "user_keys" ADD COLUMN "accountKeyNonceRec" varchar(32);--> statement-breakpoint
ALTER TABLE "user_keys" ADD COLUMN "encBoxPriv" varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE "user_keys" ADD COLUMN "boxPrivIv" varchar(16) NOT NULL;--> statement-breakpoint
ALTER TABLE "user_keys" ADD COLUMN "encSignPriv" varchar(108) NOT NULL;--> statement-breakpoint
ALTER TABLE "user_keys" ADD COLUMN "signPrivIv" varchar(16) NOT NULL;--> statement-breakpoint
ALTER TABLE "user_keys" DROP COLUMN "kdfSalt";--> statement-breakpoint
ALTER TABLE "user_keys" DROP COLUMN "encryptedBoxPriv";--> statement-breakpoint
ALTER TABLE "user_keys" DROP COLUMN "boxPrivNonce";--> statement-breakpoint
ALTER TABLE "user_keys" DROP COLUMN "usernamekey";--> statement-breakpoint
ALTER TABLE "user_kdf" ADD CONSTRAINT "user_kdf_userId_users_id_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE;