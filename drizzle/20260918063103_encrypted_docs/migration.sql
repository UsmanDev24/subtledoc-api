ALTER TABLE "docs_snaps" ADD COLUMN "metadata" bytea NOT NULL;--> statement-breakpoint
ALTER TABLE "docs_snaps" ADD COLUMN "metadata_nonce" varchar(32) NOT NULL;--> statement-breakpoint
ALTER TABLE "docs_snaps" ADD COLUMN "content_nonce" varchar(32) NOT NULL;--> statement-breakpoint
ALTER TABLE "docs_snaps" ADD COLUMN "key" varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE "docs_snaps" ADD COLUMN "key_nonce" varchar(32) NOT NULL;--> statement-breakpoint
ALTER TABLE "docs" ADD COLUMN "metadata" bytea NOT NULL;--> statement-breakpoint
ALTER TABLE "docs" ADD COLUMN "metadata_nonce" varchar(32) NOT NULL;--> statement-breakpoint
ALTER TABLE "docs" ADD COLUMN "content_nonce" varchar(32) NOT NULL;--> statement-breakpoint
ALTER TABLE "docs" ADD COLUMN "key" varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE "docs" ADD COLUMN "key_nonce" varchar(32) NOT NULL;--> statement-breakpoint
ALTER TABLE "docs_snaps" DROP COLUMN "preview";--> statement-breakpoint
ALTER TABLE "docs_snaps" DROP COLUMN "remark";--> statement-breakpoint
ALTER TABLE "docs" DROP COLUMN "title";--> statement-breakpoint
ALTER TABLE "docs" DROP COLUMN "preview";--> statement-breakpoint
ALTER TABLE "docs" DROP COLUMN "remark";--> statement-breakpoint
ALTER TABLE "docs_snaps" ALTER COLUMN "content" SET DATA TYPE bytea USING "content"::bytea;--> statement-breakpoint
ALTER TABLE "docs" ALTER COLUMN "content" SET DATA TYPE bytea USING "content"::bytea;