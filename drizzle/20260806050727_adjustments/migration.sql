ALTER TABLE "docs_snaps" ADD COLUMN "authorId" uuid NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "image" varchar;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "avatarKey" varchar;--> statement-breakpoint
ALTER TABLE "docs_snaps" ADD CONSTRAINT "docs_snaps_authorId_users_id_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;