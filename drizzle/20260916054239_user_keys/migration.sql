CREATE TABLE "user_keys" (
	"userId" uuid PRIMARY KEY,
	"boxPub" varchar(64) NOT NULL,
	"signPub" varchar(64),
	"kdfSalt" varchar(64) NOT NULL,
	"encryptedBoxPriv" text NOT NULL,
	"boxPrivNonce" varchar(48) NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "kdfSalt" varchar NOT NULL;--> statement-breakpoint
ALTER TABLE "user_keys" ADD CONSTRAINT "user_keys_userId_users_id_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE;