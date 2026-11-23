CREATE TABLE "accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"accountId" text NOT NULL,
	"providerId" text NOT NULL,
	"userId" uuid NOT NULL,
	"accessToken" text,
	"refreshToken" text,
	"idToken" text,
	"accessTokenExpiresAt" timestamp,
	"refreshTokenExpiresAt" timestamp,
	"scope" text,
	"password" text,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "docs_files" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"type" varchar NOT NULL,
	"name" varchar,
	"size" integer NOT NULL,
	"remark" varchar,
	"docId" uuid NOT NULL,
	"ownerId" uuid NOT NULL,
	"mediaKey" uuid UNIQUE,
	"createdAt" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "docs_snaps" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"metadata" bytea NOT NULL,
	"metadata_nonce" varchar(32) NOT NULL,
	"content" bytea NOT NULL,
	"content_nonce" varchar(32) NOT NULL,
	"key" varchar(108) NOT NULL,
	"docId" uuid NOT NULL,
	"authorId" uuid NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "docs" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"metadata" bytea NOT NULL,
	"metadata_nonce" varchar(32) NOT NULL,
	"content" bytea NOT NULL,
	"content_nonce" varchar(32) NOT NULL,
	"key" varchar(108) NOT NULL,
	"authorId" uuid NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "docs_to_tags" (
	"docId" uuid,
	"tagId" uuid,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "docs_to_tags_id" PRIMARY KEY("tagId","docId")
);
--> statement-breakpoint
CREATE TABLE "global_usage" (
	"id" varchar PRIMARY KEY,
	"bytes_used" integer DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"expiresAt" timestamp NOT NULL,
	"token" text NOT NULL UNIQUE,
	"ipAddress" text,
	"userAgent" text,
	"userId" uuid NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tags" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"name" varchar NOT NULL,
	"authorId" uuid NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tags_authorId_name_unique" UNIQUE NULLS NOT DISTINCT("authorId","name")
);
--> statement-breakpoint
CREATE TABLE "twoFactors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"secret" text NOT NULL,
	"backupCodes" text NOT NULL,
	"userId" uuid NOT NULL,
	"verified" boolean DEFAULT true,
	"failedVerificationCount" integer DEFAULT 0,
	"lockedUntil" timestamp
);
--> statement-breakpoint
CREATE TABLE "user_keys" (
	"userId" uuid PRIMARY KEY,
	"boxPub" varchar(44) NOT NULL,
	"signPub" varchar(44) NOT NULL,
	"encAccountKey" varchar(64) NOT NULL,
	"accountKeyIv" varchar(16) NOT NULL,
	"encAccountKeyRec" varchar(64),
	"accountKeyIvRec" varchar(16),
	"encBoxPriv" varchar(64) NOT NULL,
	"boxPrivIv" varchar(16) NOT NULL,
	"encSignPriv" varchar(108) NOT NULL,
	"signPrivIv" varchar(16) NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users_storage" (
	"userId" uuid PRIMARY KEY,
	"bytes_used" integer DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7(),
	"username" varchar UNIQUE,
	"displayUsername" varchar,
	"email" varchar NOT NULL UNIQUE,
	"emailVerified" boolean DEFAULT false NOT NULL,
	"name" varchar NOT NULL,
	"image" varchar,
	"avatarKey" varchar,
	"avatarSize" integer,
	"avatarUrl" varchar,
	"deletedAt" timestamp with time zone,
	"kdfVersion" integer DEFAULT 1,
	"twoFactorEnabled" boolean DEFAULT false NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "verifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"identifier" text NOT NULL,
	"value" text NOT NULL,
	"expiresAt" timestamp NOT NULL,
	"createdAt" timestamp with time zone DEFAULT now() NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "accounts_userId_idx" ON "accounts" ("userId");--> statement-breakpoint
CREATE INDEX "docs_files_ownerId_docId_index" ON "docs_files" ("ownerId","docId");--> statement-breakpoint
CREATE INDEX "docs_snaps_docId_authorId_id_index" ON "docs_snaps" ("docId","authorId","id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "docs_authorId_id_index" ON "docs" ("authorId","id" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "docs_to_tags_docId_createdAt_index" ON "docs_to_tags" ("docId","createdAt");--> statement-breakpoint
CREATE INDEX "docs_to_tags_tagId_createdAt_index" ON "docs_to_tags" ("tagId","createdAt" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "sessions_userId_idx" ON "sessions" ("userId");--> statement-breakpoint
CREATE INDEX "sessions_token_index" ON "sessions" ("token");--> statement-breakpoint
CREATE INDEX "twoFactors_secret_idx" ON "twoFactors" ("secret");--> statement-breakpoint
CREATE INDEX "twoFactors_userId_idx" ON "twoFactors" ("userId");--> statement-breakpoint
CREATE INDEX "verifications_identifier_idx" ON "verifications" ("identifier");--> statement-breakpoint
ALTER TABLE "accounts" ADD CONSTRAINT "accounts_userId_users_id_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "docs_files" ADD CONSTRAINT "docs_files_docId_docs_id_fkey" FOREIGN KEY ("docId") REFERENCES "docs"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "docs_files" ADD CONSTRAINT "docs_files_ownerId_users_id_fkey" FOREIGN KEY ("ownerId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "docs_snaps" ADD CONSTRAINT "docs_snaps_docId_docs_id_fkey" FOREIGN KEY ("docId") REFERENCES "docs"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "docs_snaps" ADD CONSTRAINT "docs_snaps_authorId_users_id_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "docs" ADD CONSTRAINT "docs_authorId_users_id_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "docs_to_tags" ADD CONSTRAINT "docs_to_tags_docId_docs_id_fkey" FOREIGN KEY ("docId") REFERENCES "docs"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "docs_to_tags" ADD CONSTRAINT "docs_to_tags_tagId_tags_id_fkey" FOREIGN KEY ("tagId") REFERENCES "tags"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_userId_users_id_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "tags" ADD CONSTRAINT "tags_authorId_users_id_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "twoFactors" ADD CONSTRAINT "twoFactors_userId_users_id_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "user_keys" ADD CONSTRAINT "user_keys_userId_users_id_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE;--> statement-breakpoint
ALTER TABLE "users_storage" ADD CONSTRAINT "users_storage_userId_users_id_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;