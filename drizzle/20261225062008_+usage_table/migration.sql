CREATE TABLE "user_usage" (
	"userId" uuid PRIMARY KEY,
	"bucketBytesUsed" bigint DEFAULT 0 NOT NULL,
	"updatedAt" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP TABLE "users_storage";--> statement-breakpoint
ALTER TABLE "global_usage" RENAME COLUMN "bytes_used" TO "bucketBytesUsed";--> statement-breakpoint
ALTER TABLE "global_usage" ADD COLUMN "updatedAt" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "global_usage" ALTER COLUMN "id" SET DATA TYPE integer USING "id"::integer;--> statement-breakpoint
ALTER TABLE "global_usage" ALTER COLUMN "id" SET DEFAULT 1;--> statement-breakpoint
ALTER TABLE "global_usage" ALTER COLUMN "bucketBytesUsed" SET DATA TYPE bigint USING "bucketBytesUsed"::bigint;--> statement-breakpoint
ALTER TABLE "global_usage" ALTER COLUMN "bucketBytesUsed" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "user_usage" ADD CONSTRAINT "user_usage_userId_users_id_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "global_usage" ADD CONSTRAINT "global_usage_singleton_id" CHECK ("id" = 1);